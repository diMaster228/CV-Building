function onChange(e) {
  checkAndProcess();
}

function checkAndProcess() {
  var lock = LockService.getScriptLock();
  // Небольшая задержка, чтобы Workspace Studio успел прописать все данные
  Utilities.sleep(Math.random() * 2000); 
  
  if (!lock.tryLock(30000)) {
    Logger.log("Другой экземпляр скрипта уже запущен. Пропускаем.");
    return;
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName("Sheet1");
    if (!sheet) return;

    var lastRow = sheet.getLastRow();
    if (lastRow < 2) return;

    for (var row = 2; row <= lastRow; row++) {
      var jsonStr     = sheet.getRange(row, COL_JSON).getValue(); 
      var originalUrl = sheet.getRange(row, COL_URL_ORIG).getValue(); 
      var resultUrl   = sheet.getRange(row, COL_URL_RES).getValue(); 
      var status      = sheet.getRange(row, COL_STATUS).getValue(); 

      // Очищаем URL от Markdown (если есть)
      if (originalUrl) {
        var mdMatch = originalUrl.toString().match(/\[.*?\]\((.*?)\)/);
        if (mdMatch) originalUrl = mdMatch[1];
      }

      // Проверки: нужно ли обрабатывать эту строку?
      if (!jsonStr || jsonStr.toString().trim().length < 5) continue;
      if (resultUrl && resultUrl.toString().trim().length > 0) continue;
      if (status && (status.indexOf("Processing") !== -1 || status.indexOf("✅") !== -1)) continue;
      if (!originalUrl || originalUrl.toString().trim().length === 0) continue;

      // Начинаем обработку
      sheet.getRange(row, COL_STATUS).setValue("⏳ Processing");
      sheet.getRange(row, COL_TIME).setValue(new Date().toLocaleTimeString());
      sheet.getRange(row, COL_URL_ORIG).setValue(originalUrl);

      try {
        var jsonData = parseAndCleanJson(jsonStr);

        // ЛОГИКА БАТЧА (обработка нескольких CV из одного запроса)
        if (jsonData.cvs && Array.isArray(jsonData.cvs)) {
          processBatch(sheet, row, jsonData, originalUrl);
          continue;
        }

        // ЛОГИКА ОДИНОЧНОГО CV
        var tid = extractIdFromUrl(originalUrl);
        var outputName = generateOutputName(jsonData);
        var url = injectDataIntoCV(tid, outputName, jsonData);

        sheet.getRange(row, COL_URL_RES).setValue(url);
        sheet.getRange(row, COL_STATUS).setValue("✅ Done");
        sheet.getRange(row, COL_TIME).setValue(new Date().toLocaleTimeString());

      } catch (err) {
        sheet.getRange(row, COL_STATUS).setValue("❌ Failed");
        sheet.getRange(row, COL_TIME).setValue(err.message);
        Logger.log("Row " + row + " error: " + err.message);
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function processBatch(sheet, row, jsonData, originalUrl) {
  var batchTotal = jsonData.cvs.length;
  var batchDone = 0;
  sheet.getRange(row, COL_STATUS).setValue("⏳ Processing Batch (" + batchTotal + ")");
  
  // Пауза 10 сек, чтобы система триггеров "успокоилась" после записи JSON
  Utilities.sleep(10000);
  
  var resultUrls = [];
  
  jsonData.cvs.forEach(function(singleCv, idx) {
    try {
      var rawUrl = singleCv.original_url || originalUrl;
      var itemUrl = unwrapUrl(rawUrl);
      var tid = extractIdFromUrl(itemUrl);
      
      Logger.log("⚙️ Processing Item: " + (idx+1));
      Logger.log("🔗 Raw URL: " + rawUrl);
      Logger.log("🔗 Unwrapped: " + itemUrl);
      Logger.log("🆔 Extracted ID: " + tid);

      if (!tid) throw new Error("Could not extract ID from URL: " + itemUrl);

      var cTs = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd_HHmm");
      var cName = (singleCv.page1 && singleCv.page1.name) ? singleCv.page1.name.trim() : "Candidate";
      var cOutputName = cName + " _ Tailored _ " + cTs;
      
      var resUrl = injectDataIntoCV(tid, cOutputName, singleCv);
      batchDone++;
      resultUrls.push(resUrl);
      
      var now = new Date();
      var msTime = Utilities.formatDate(now, Session.getScriptTimeZone(), "HH:mm:ss.SSS");
      
      // Записываем результат как новую строку (со статусом Logged, чтобы не вызывать дубликаты уведомлений)
      sheet.appendRow([
        JSON.stringify(singleCv), 
        itemUrl, 
        resUrl, 
        "✅ Done (Logged)", 
        msTime
      ]);
      
      SpreadsheetApp.flush(); 
      Utilities.sleep(7000); // Пауза 7 сек между кандидатами
      
    } catch (batchErr) {
      var errName = (singleCv.page1 && singleCv.page1.name) ? singleCv.page1.name : "Candidate " + (idx+1);
      sheet.appendRow(["", "", "", "❌ " + errName + ": " + batchErr.message, new Date().toLocaleTimeString()]);
    }
  });
  
  // Устанавливаем статус исходной строки в ✅ Done, чтобы триггеры уведомлений сработали,
  // и записываем ссылки на все сгенерированные файлы через новую строку
  if (resultUrls.length > 0) {
    sheet.getRange(row, COL_STATUS).setValue("✅ Done");
    sheet.getRange(row, COL_URL_RES).setValue(resultUrls.join("\n"));
  } else {
    sheet.getRange(row, COL_STATUS).setValue("❌ Failed");
    sheet.getRange(row, COL_URL_RES).setValue("Batch failed");
  }
}

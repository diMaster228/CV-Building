

function injectProjectData(body, projectsArray, jsonData) {
  var tables = body.getTables();
  var projectMatches = [];
  
  // Находим все блоки проектов в шаблоне
  tables.forEach(function(table) {
    for (var r = 0; r < table.getNumRows(); r++) {
      var row = table.getRow(r);
      if (row.getNumCells() > 1) {
        var rowText = row.getText().toLowerCase();
        if (rowText.indexOf("responsibilit") !== -1 && (rowText.indexOf("project role") !== -1 || rowText.indexOf("projectrole") !== -1)) {
          projectMatches.push({ left: row.getCell(0), right: row.getCell(1), table: table });
        }
      }
    }
  });

  var updatedIndices = {};
  var processedNames = {};
  
  projectsArray.forEach(function(projData, arrayIdx) {
    // Skip if essential fields missing
    if (!projData.project_name && !projData.project_description && !projData.responsibilities) return;
    // Skip duplicate project names
    var nameKey = projData.project_name ? projData.project_name.trim().toLowerCase() : null;
    if (nameKey && processedNames[nameKey]) {
      Logger.log("⚠️ Предупреждение: проект с именем '" + projData.project_name + "' уже обработан, пропуск.");
      return;
    }

    // Если индекс не прислан, берем его из порядка в массиве (0, 1, 2...)
    var targetIdx = (typeof projData.project_index === 'number') ? projData.project_index : arrayIdx;
    
    // Ensure we have enough project template blocks; clone only when necessary
    while (targetIdx >= projectMatches.length) {
      // Clone the last existing block
      var lastMatch = projectMatches[projectMatches.length - 1];
      var lastTable = lastMatch.table;
      var clonedTable = lastTable.copy();
      
      var directChild = getDirectBodyChild(lastTable);
      if (!directChild) {
        Logger.log("⚠️ Ошибка: не удалось найти прямой дочерний элемент тела для таблицы проекта.");
        break;
      }
      var parent = directChild.getParent();
      if (!parent) {
        Logger.log("⚠️ Ошибка: родительский элемент тела равен null.");
        break;
      }
      var insertIdx = parent.getChildIndex(directChild) + 1;
      var insertedTable = parent.insertTable(insertIdx, clonedTable);
      parent.insertParagraph(insertIdx + 1, ""); // spacing paragraph
      
      // Find the correct row in the cloned table containing project fields
      var foundRow = null;
      for (var r = 0; r < insertedTable.getNumRows(); r++) {
        var row = insertedTable.getRow(r);
        if (row.getNumCells() > 1) {
          var rowText = row.getText().toLowerCase();
          if (rowText.indexOf("responsibilit") !== -1 && (rowText.indexOf("project role") !== -1 || rowText.indexOf("projectrole") !== -1)) {
            foundRow = row;
            break;
          }
        }
      }
      var targetRow = foundRow || insertedTable.getRow(0);
      projectMatches.push({ left: targetRow.getCell(0), right: targetRow.getCell(1), table: insertedTable });
      Logger.log("✨ Автоматически клонирован и добавлен новый блок проекта для индекса " + (projectMatches.length - 1));
    }

    if (targetIdx >= projectMatches.length) {
      Logger.log("⚠️ Предупреждение: Проект '" + projData.project_name + "' не поместился в шаблон (индекс " + targetIdx + ")");
      return;
    }

    updatedIndices[targetIdx] = true;
    // Record name as processed
    if (nameKey) processedNames[nameKey] = true;
    var c0 = projectMatches[targetIdx].left;
    var c1 = projectMatches[targetIdx].right;

    // Заполнение Названия и Описания
    if (projData.project_name && c0.getNumChildren() > 0) {
      safeSetText(c0.getChild(0), projData.project_name.toUpperCase(), true);
    }
    if (projData.project_description && c0.getNumChildren() > 1) {
      safeSetText(c0.getChild(1), projData.project_description, false, "#000000");
    }

    // Роли, Периоды и Заголовки
    var roleIdx = -1, periodIdx = -1, respHeaderIdx = -1, envHeaderIdx = -1;
    for (var i = 0; i < c1.getNumChildren(); i++) {
      var child = c1.getChild(i);
      var txt = getTextSafe(child).toLowerCase().trim();
      if (txt.indexOf("project role") !== -1 || txt.indexOf("projectrole") !== -1) roleIdx = i + 1;
      if (txt.indexOf("period") === 0 && txt.length < 10) periodIdx = i + 1;
      if (txt.indexOf("responsibilit") !== -1)   respHeaderIdx = i;
      
      if (child.getType() == DocumentApp.ElementType.TABLE) {
        if (txt.indexOf("environment") !== -1) envHeaderIdx = i;
      } else {
        if (txt.indexOf("environment") === 0 && txt.length < 20 && txt.indexOf(",") === -1) envHeaderIdx = i;
      }
    }

    if (roleIdx !== -1) { 
      var rt = projData.project_role || projData.role || ""; 
      if (rt) safeSetText(c1.getChild(roleIdx), rt); 
    }
    if (periodIdx !== -1) { 
      var pt = projData.project_period || projData.period || ""; 
      if (pt) safeSetText(c1.getChild(periodIdx), pt); 
    }

    // Responsibilities (Буллиты)
    var resps = [];
    if (projData.responsibilities) {
      projData.responsibilities.forEach(function(r) {
        if (r) r.toString().split(/\n+/).forEach(function(p) { if (p.trim()) resps.push(p.trim()); });
      });
    }

    var startIdx = (respHeaderIdx !== -1) ? respHeaderIdx + 1 : -1;
    var endIdx   = (envHeaderIdx  !== -1) ? envHeaderIdx      : c1.getNumChildren();

    if (startIdx !== -1 && startIdx <= endIdx) {
      var templateEl = c1.getChild(startIdx).copy();
      for (var k = endIdx - 1; k >= startIdx; k--) { c1.removeChild(c1.getChild(k)); }
      resps.forEach(function(text, j) {
        var fullText = text.trim().replace(/[;.]$/, "") + (j === resps.length - 1 ? "." : ";");
        var nEl = templateEl.copy();
        safeSetText(nEl, fullText);
        if (nEl.getType() == DocumentApp.ElementType.LIST_ITEM) {
          c1.insertListItem(startIdx + j, nEl.asListItem().setBold(false));
        } else {
          c1.insertParagraph(startIdx + j, nEl.asParagraph().setBold(false));
        }
      });
      if (envHeaderIdx !== -1) {
        envHeaderIdx = startIdx + resps.length;
      }
    }

    // Environment
    if (envHeaderIdx !== -1 && projData.environment) {
      var envClean = projData.environment.trim().replace(/\.+$/, "") + ".";
      var envChild = c1.getChild(envHeaderIdx);
      if (envChild.getType() == DocumentApp.ElementType.TABLE) {
         var table = envChild.asTable();
         if (table.getNumRows() > 1) safeSetText(table.getRow(table.getNumRows() - 1).getCell(0), envClean);
         else safeSetText(envChild, envClean);
      } else if (envHeaderIdx + 1 < c1.getNumChildren()) {
         safeSetText(c1.getChild(envHeaderIdx + 1), envClean);
      }
    }
  });

  // Удаляем блоки шаблона, которые остались пустыми
  if (jsonData.projects || projectsArray.length > 0) {
    for (var k = projectMatches.length - 1; k >= 0; k--) {
      if (!updatedIndices[k]) {
        var direct = getDirectBodyChild(projectMatches[k].table);
        if (direct) body.removeChild(direct);
      }
    }
  }
}

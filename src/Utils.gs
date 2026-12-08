function safeSetText(element, text, forceBold, forceColor) {
  if (!element || !text || text.toString().trim().length === 0) return;
  var type = element.getType();
  
  if (type == DocumentApp.ElementType.PARAGRAPH || type == DocumentApp.ElementType.LIST_ITEM) {
    var p = (type == DocumentApp.ElementType.PARAGRAPH) ? element.asParagraph() : element.asListItem();
    var origFont = null, origSize = null, origBold = null, origColor = null;
    
    if (p.getNumChildren() > 0 && p.getChild(0).getType() == DocumentApp.ElementType.TEXT) {
      var textEl = p.getChild(0).asText();
      origFont = textEl.getFontFamily();
      origSize = textEl.getFontSize();
      origBold = textEl.isBold();
      origColor = textEl.getForegroundColor();
    } else if (p.getText().length > 0) {
      var et = p.editAsText();
      origFont = et.getFontFamily(0); origSize = et.getFontSize(0); 
      origBold = et.isBold(0); origColor = et.getForegroundColor(0);
    }
    
    p.setText(text);
    
    if (text.length > 0) {
      var et2 = p.editAsText();
      if (origFont) et2.setFontFamily(0, text.length - 1, origFont);
      if (origSize) et2.setFontSize(0, text.length - 1, origSize);
      var targetBold = (typeof forceBold === "boolean") ? forceBold : (origBold === true);
      et2.setBold(0, text.length - 1, targetBold);
      var targetColor = forceColor ? forceColor : origColor;
      if (targetColor) et2.setForegroundColor(0, text.length - 1, targetColor);
    }
  } else if (type == DocumentApp.ElementType.TABLE) {
    var cell = element.asTable().getRow(0).getCell(0);
    if (cell.getNumChildren() > 0) safeSetText(cell.getChild(0), text, forceBold, forceColor);
  }
}

function getTextSafe(element) {
  if (!element) return "";
  var type = element.getType();
  if (type == DocumentApp.ElementType.PARAGRAPH) return element.asParagraph().getText();
  if (type == DocumentApp.ElementType.LIST_ITEM)  return element.asListItem().getText();
  if (type == DocumentApp.ElementType.TABLE)      return element.asTable().getText();
  return "";
}

function unwrapUrl(url) {
  var itemUrl = url.toString().trim();
  // Очистка от Markdown [text](url)
  var mdMatch = itemUrl.match(/\[.*?\]\((.*?)\)/);
  if (mdMatch) itemUrl = mdMatch[1];
  
  var unwrapMatch = itemUrl.match(/[?&]q=([^&]+)/);
  while (unwrapMatch) {
    itemUrl = decodeURIComponent(unwrapMatch[1]);
    unwrapMatch = itemUrl.match(/[?&]q=([^&]+)/);
  }
  return itemUrl;
}

function extractIdFromUrl(url) {
  if (!url) return null;
  var cleanUrl = url.split(/[?#]/)[0];
  var m = cleanUrl.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : null;
}

function parseAndCleanJson(jsonStr) {
  var rawStr = jsonStr.toString().trim();
  var startIdx = rawStr.indexOf('{');
  var endIdx = rawStr.lastIndexOf('}');
  if (startIdx === -1 || endIdx === -1) throw new Error("JSON structure not found");
  
  var cleanJson = rawStr.substring(startIdx, endIdx + 1);
  
  // Убираем _thought_process, если он ломает парсинг
  cleanJson = cleanJson.replace(/"_thought_process"\s*:\s*[\s\S]*?,\s*(?="(?:page1|projects|skills_matrix|cvs)"\s*:)/g, '');
  cleanJson = cleanJson.replace(/,\s*"_thought_process"\s*:\s*[\s\S]*?(?=\s*\})/g, '');
  
  try {
    var parsedObj = JSON.parse(cleanJson);
    return cleanObjectRecursively(parsedObj);
  } catch (e) {
    Logger.log("JSON Parse Error. Cleaned string length: " + cleanJson.length);
    throw new Error("Invalid JSON: " + e.message);
  }
}

function generateOutputName(jsonData) {
  var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd_HHmm");
  var name = "CV";
  if (jsonData.page1 && jsonData.page1.name) name = jsonData.page1.name.trim();
  else if (jsonData.project_name) name = jsonData.project_name.trim();
  return name + " _ " + ts;
}

function getDirectBodyChild(element) {
  var parent = element.getParent();
  while (parent && parent.getType() !== DocumentApp.ElementType.BODY_SECTION) {
    element = parent;
    parent = element.getParent();
  }
  return (parent && parent.getType() === DocumentApp.ElementType.BODY_SECTION) ? element : null;
}

function insertElementAt(parent, index, element) {
  var type = element.getType();
  if (type == DocumentApp.ElementType.PARAGRAPH) parent.insertParagraph(index, element.asParagraph());
  else if (type == DocumentApp.ElementType.LIST_ITEM) parent.insertListItem(index, element.asListItem());
  else if (type == DocumentApp.ElementType.TABLE) parent.insertTable(index, element.asTable());
}

function appendElementTo(parent, element) {
  var type = element.getType();
  if (type == DocumentApp.ElementType.PARAGRAPH) parent.appendParagraph(element.asParagraph());
  else if (type == DocumentApp.ElementType.LIST_ITEM) parent.appendListItem(element.asListItem());
  else if (type == DocumentApp.ElementType.TABLE) parent.appendTable(element.asTable());
}

function cleanObjectRecursively(obj) {
  if (obj === null || obj === undefined) return obj;
  
  if (typeof obj === "string") {
    return cleanTextOfUrls(obj);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(function(item) { return cleanObjectRecursively(item); });
  }
  
  if (typeof obj === "object") {
    var cleaned = {};
    for (var key in obj) {
      if (obj.hasOwnProperty(key)) {
        if (key === "original_url") {
          cleaned[key] = obj[key]; // Сохраняем ссылку на оригинальное CV без изменений
        } else {
          cleaned[key] = cleanObjectRecursively(obj[key]);
        }
      }
    }
    return cleaned;
  }
  
  return obj;
}

function cleanTextOfUrls(str) {
  if (typeof str !== "string") return str;
  
  // 1. Сначала ищем Google Redirect URLs
  // Пример: https://www.google.com/url?q=https://asp.net&sa=E&source=workflows
  var googleUrlRegex = /https:\/\/www\.google\.com\/url\?q=([^&]+)(?:&[a-zA-Z0-9_=-]+)*/g;
  str = str.replace(googleUrlRegex, function(match, qVal) {
    var decoded = decodeURIComponent(qVal);
    // Очищаем от протоколов и www
    var clean = decoded.replace(/https?:\/\/(?:www\.)?/, "").replace(/\/$/, "");
    if (clean.toLowerCase() === "asp.net") return "ASP.NET";
    if (clean.toLowerCase() === "reactjs.org" || clean.toLowerCase() === "react.dev") return "React";
    if (clean.toLowerCase() === "nodejs.org") return "Node.js";
    return clean;
  });
  
  // 2. Ищем любые оставшиеся прямые URL-адреса (например, https://asp.net)
  var directUrlRegex = /https?:\/\/(?:www\.)?([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})(?:\/[^\s,]*)?/g;
  str = str.replace(directUrlRegex, function(match, host) {
    var clean = host.toLowerCase().trim();
    if (clean === "asp.net") return "ASP.NET";
    if (clean === "reactjs.org" || clean === "react.dev") return "React";
    if (clean === "nodejs.org") return "Node.js";
    return clean;
  });
  
  // 3. Очищаем от остатков Markdown ссылок [Text](URL), если Gemini вернул их
  // Пример: [ASP.NET](https://asp.net) -> ASP.NET
  var mdLinkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  str = str.replace(mdLinkRegex, "$1");
  
  return str;
}

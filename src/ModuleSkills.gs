function injectSkillsMatrix(body, skillsMatrix, fullJsonData) {
  try {
    var tables = body.getTables();
    var st = tables[tables.length - 1];
    if (st.getNumRows() < 2 || st.getRow(0).getText().toLowerCase().indexOf("skills") === -1) return;
    
    // Пересчитываем года опыта и последний год использования на основе проектов
    recalculateSkillsMatrixDates(skillsMatrix, fullJsonData);
    
    var dataMap = {};
    skillsMatrix.forEach(function(e) { 
      dataMap[e.category.toLowerCase().trim()] = {
        originalName: e.category,
        skills: e.skills
      }; 
    });
    
    var predefinedOrder = ["programming languages", "markup & style languages", "frontend", "backend", "cloud", "power platform", "sharepoint", "copilot studio", "ai tools", "microsoft 365", "databases", "crm & erp", "project management", "business analysis", "version control systems"];
    var order = [];
    predefinedOrder.forEach(function(cat) { if (dataMap[cat]) order.push(cat); });
    
    // Добавляем любые кастомные категории, которых нет в predefinedOrder
    for (var key in dataMap) {
      if (order.indexOf(key) === -1) {
        var vcsIdx = order.indexOf("version control systems");
        if (vcsIdx !== -1) order.splice(vcsIdx, 0, key); else order.push(key);
      }
    }
    
    // Сохраняем копию строки в качестве шаблона для форматирования
    var templateRow = st.getRow(1).copy();
    
    // Удаляем все существующие строки с данными
    while (st.getNumRows() > 1) {
      st.removeRow(1);
    }
    
    // Генерируем строки динамически в правильном порядке
    order.forEach(function(catKey) {
      var d = dataMap[catKey];
      if (d && d.skills && d.skills.length > 0) {
        var newRow = templateRow.copy();
        
        // Заполняем категорию (передаем первый дочерний параграф ячейки)
        safeSetText(newRow.getCell(0).getChild(0), d.originalName, true);
        
        // Заполняем навыки, года и последний год использования
        updateMultiParaCell(newRow.getCell(1), d.skills.map(function(s) { return s.name; }), true, "#000000"); // Force Black & Bold
        updateMultiParaCell(newRow.getCell(2), d.skills.map(function(s) { return String(s.years); }), false, "#000000");
        updateMultiParaCell(newRow.getCell(3), d.skills.map(function(s) { return String(s.last_used); }), false, "#000000");
        
        st.appendTableRow(newRow);
      }
    });
    
    Logger.log("✅ Skills matrix injected dynamically in sorted order.");
  } catch (e) { Logger.log("ERROR injectSkillsMatrix: " + e.message); throw e; }
}

function updateMultiParaCell(cell, values, forceBold, forceColor) {
  var existing = cell.getNumChildren();
  for (var i = 0; i < Math.max(values.length, existing); i++) {
    if (i < existing && i < values.length) {
      safeSetText(cell.getChild(i), values[i], forceBold, forceColor);
    } else if (i >= existing && i < values.length) {
      var np = cell.getChild(0).copy(); 
      np.asParagraph().setText(values[i]);
      var text = np.asParagraph().editAsText();
      text.setBold(!!forceBold);
      if (forceColor) text.setForegroundColor(forceColor);
      cell.insertParagraph(i, np.asParagraph()); existing++;
    } else {
      cell.removeChild(cell.getChild(values.length)); existing--; i--;
    }
  }
}

/**
 * Пересчитывает года опыта и последний год использования для каждого навыка
 * на основе длительности проектов и их окружения (environment).
 */
function recalculateSkillsMatrixDates(skillsMatrix, fullJsonData) {
  var projects = [];
  if (fullJsonData) {
    if (fullJsonData.projects && Array.isArray(fullJsonData.projects)) {
      projects = fullJsonData.projects;
    } else if (fullJsonData.project_name) {
      projects = [fullJsonData];
    }
  }
  
  if (projects.length === 0) return;
  
  // Парсим периоды всех проектов
  var parsedProjects = [];
  projects.forEach(function(proj) {
    var period = proj.project_period || proj.period;
    var duration = 0;
    var endYear = 0;
    
    if (period) {
      var dates = parsePeriod(period);
      if (dates) {
        endYear = dates.endYear;
        var months = (dates.endYear - dates.startYear) * 12 + (dates.endMonth - dates.startMonth) + 1;
        duration = months / 12;
      }
    }
    
    parsedProjects.push({
      duration: duration,
      endYear: endYear,
      env: (proj.environment || '').toString().toLowerCase().trim()
    });
  });
  
  // Находим лимит общего опыта кандидата (например, 7 из "7+")
  var expStr = "";
  if (fullJsonData) {
    if (fullJsonData.page1 && fullJsonData.page1.experience) {
      expStr = fullJsonData.page1.experience.toString();
    } else if (fullJsonData.experience) {
      expStr = fullJsonData.experience.toString();
    }
  }
  var maxExperienceCap = 99;
  if (expStr) {
    var match = expStr.match(/(\d+)/);
    if (match) {
      maxExperienceCap = parseInt(match[1]);
    }
  }
  
  // Обновляем каждый навык
  skillsMatrix.forEach(function(catObj) {
    if (catObj.skills && Array.isArray(catObj.skills)) {
      catObj.skills.forEach(function(s) {
        var sName = s.name.toLowerCase().trim();
        var totalYears = 0;
        var maxEndYear = 0;
        var found = false;
        
        parsedProjects.forEach(function(pp) {
          if (pp.env) {
            // Разделяем по запятым и ищем совпадение
            var items = pp.env.split(',').map(function(item) { return item.trim(); });
            var matched = items.some(function(item) {
              var cleanItem = item.replace(/\s+/g, '');
              var cleanSName = sName.replace(/\s+/g, '');
              // Ищем полное совпадение или взаимное вхождение
              return cleanItem === cleanSName || cleanItem.indexOf(cleanSName) !== -1 || cleanSName.indexOf(cleanItem) !== -1;
            });
            
            if (matched) {
              totalYears += pp.duration;
              if (pp.endYear > maxEndYear) {
                maxEndYear = pp.endYear;
              }
              found = true;
            }
          }
        });
        
        if (found) {
          s.last_used = maxEndYear;
          var calculatedYears = Math.max(1, Math.round(totalYears));
          s.years = Math.min(calculatedYears, maxExperienceCap);
        } else {
          // Если навык не найден в окружении проектов, оставляем исходный (но не выше лимита)
          var y = parseInt(s.years);
          y = (isNaN(y) || y <= 0) ? 1 : y;
          s.years = Math.min(y, maxExperienceCap);
          
          var lu = parseInt(s.last_used);
          if (isNaN(lu) || lu <= 1990) {
            var fallbackYear = new Date().getFullYear();
            if (parsedProjects.length > 0) {
              var yearsList = parsedProjects.map(function(p) { return p.endYear; }).filter(function(y) { return y > 0; });
              if (yearsList.length > 0) fallbackYear = Math.max.apply(null, yearsList);
            }
            s.last_used = fallbackYear;
          } else {
            s.last_used = lu;
          }
        }
      });
    }
  });
}

/**
 * Вспомогательный метод парсинга строки периода ("MM.YYYY - MM.YYYY" или "MM.YYYY - Till Now")
 */
function parsePeriod(periodStr) {
  if (!periodStr) return null;
  var parts = periodStr.split('-');
  if (parts.length < 2) return null;
  
  var startPart = parts[0].trim();
  var endPart = parts[1].trim();
  
  var startM = 1, startY = 2020;
  var startMatch = startPart.match(/(\d{2})\.(\d{4})/);
  if (startMatch) {
    startM = parseInt(startMatch[1]);
    startY = parseInt(startMatch[2]);
  }
  
  var endM = new Date().getMonth() + 1;
  var endY = new Date().getFullYear();
  if (endPart.toLowerCase().indexOf("till now") === -1 && endPart.toLowerCase().indexOf("present") === -1) {
    var endMatch = endPart.match(/(\d{2})\.(\d{4})/);
    if (endMatch) {
      endM = parseInt(endMatch[1]);
      endY = parseInt(endMatch[2]);
    }
  }
  
  return {
    startMonth: startM,
    startYear: startY,
    endMonth: endM,
    endYear: endY
  };
}

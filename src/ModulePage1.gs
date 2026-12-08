function injectPage1Data(body, page1, fullJsonData) {
  try {
    if (page1.name) { var p0 = body.getParagraphs()[0]; if (p0) safeSetText(p0, page1.name); }
    if (page1.role) { var p1 = body.getParagraphs()[1]; if (p1) safeSetText(p1, page1.role.toUpperCase()); }

    var tables = body.getTables();
    if (!tables.length) return;
    
    var infoTable = tables[0];
    if (infoTable.getRow(0).getNumCells() < 2) return;
    
    var leftCell  = infoTable.getRow(0).getCell(0);
    var introCell = infoTable.getRow(0).getCell(1);

    if (!page1.tech_stack && fullJsonData && fullJsonData.skills_matrix) {
      page1.tech_stack = fullJsonData.skills_matrix.map(function(sm) {
        return { category: sm.category, value: sm.skills.map(function(s) { return s.name; }).join(", ") };
      });
    }

    var techCell = null;
    var techCellStartIdx = -1;
    var techCellContainerIdxInIntro = -1;
    var knownTechCategories = ["programming languages", "markup & style languages", "frontend", "backend", "cloud", "power platform", "sharepoint", "copilot studio", "ai tools", "microsoft 365", "databases", "crm & erp", "project management", "business analysis", "version control systems"];
    
    for (var r = 0; r < infoTable.getNumRows(); r++) {
      var row = infoTable.getRow(r);
      for (var c = 0; c < row.getNumCells(); c++) {
        if (r === 0 && c === 0) continue; 
        var cell = row.getCell(c);
        var isIntroCell = (r === 0 && c === 1);
        for (var k = 0; k < cell.getNumChildren(); k++) {
          var child = cell.getChild(k);
          if (child.getType() == DocumentApp.ElementType.TABLE) {
              var nestedTable = child.asTable();
              for (var nr = 0; nr < nestedTable.getNumRows(); nr++) {
                  for (var nc = 0; nc < nestedTable.getRow(nr).getNumCells(); nc++) {
                      var nestedCell = nestedTable.getRow(nr).getCell(nc);
                      for (var nk = 0; nk < nestedCell.getNumChildren(); nk++) {
                          var ntxt = getTextSafe(nestedCell.getChild(nk)).trim().toLowerCase();
                          if (ntxt.length > 0 && ntxt.length < 50) {
                              var isCat = knownTechCategories.some(function(cat) { return ntxt === cat || ntxt.indexOf(cat) === 0; });
                              if (!isCat && page1.tech_stack) {
                                  isCat = page1.tech_stack.some(function(item) { return item.category && ntxt.indexOf(item.category.toLowerCase().trim()) === 0; });
                              }
                              if (isCat) { techCell = nestedCell; techCellStartIdx = nk; if (isIntroCell) techCellContainerIdxInIntro = k; break; }
                          }
                      }
                      if (techCell) break;
                  }
                  if (techCell) break;
              }
          }
          if (techCell) break;
          var txt = getTextSafe(child).trim().toLowerCase();
          if (txt.length > 0 && txt.length < 50) {
              var isCat = knownTechCategories.some(function(cat) { return txt === cat || txt.indexOf(cat) === 0; });
              if (!isCat && page1.tech_stack) {
                  isCat = page1.tech_stack.some(function(item) { return item.category && txt.indexOf(item.category.toLowerCase().trim()) === 0; });
              }
              if (isCat) { techCell = cell; techCellStartIdx = k; if (isIntroCell) techCellContainerIdxInIntro = k; break; }
          }
        }
        if (techCell) break;
      }
      if (techCell) break;
    }

    if (techCell && page1.tech_stack) {
      var stackMap = {};
      page1.tech_stack.forEach(function(item) { 
        stackMap[item.category.toLowerCase().trim()] = { originalCategory: item.category, value: item.value }; 
      });
      var predefinedOrder = ["programming languages", "markup & style languages", "frontend", "backend", "cloud", "power platform", "sharepoint", "copilot studio", "ai tools", "microsoft 365", "databases", "crm & erp", "project management", "business analysis", "version control systems"];
      var order = [];
      predefinedOrder.forEach(function(cat) { if (stackMap[cat]) order.push(cat); });
      page1.tech_stack.forEach(function(item) {
        var low = item.category.toLowerCase().trim();
        if (order.indexOf(low) === -1) {
          var vcsIdx = order.indexOf("version control systems");
          if (vcsIdx !== -1) order.splice(vcsIdx, 0, low); else order.push(low);
        }
      });
      var mHead = techCell.getChild(techCellStartIdx).copy();
      var mBody = null;
      if (techCellStartIdx + 1 < techCell.getNumChildren() && getTextSafe(techCell.getChild(techCellStartIdx + 1)).trim() !== "") {
          mBody = techCell.getChild(techCellStartIdx + 1).copy();
      } else { mBody = mHead.copy(); }
      var cStartIdx = techCellStartIdx;
      while (cStartIdx > 0 && getTextSafe(techCell.getChild(cStartIdx - 1)).trim() === "") { cStartIdx--; }
      for (var i = techCell.getNumChildren() - 1; i >= cStartIdx; i--) { techCell.removeChild(techCell.getChild(i)); }
      var curIdx = cStartIdx;
      order.forEach(function(catKey) {
        var d = stackMap[catKey];
        if (d && d.value) {
          var h = mHead.copy();
          safeSetText(h, d.originalCategory, true);
          if (h.getType() == DocumentApp.ElementType.PARAGRAPH) h.asParagraph().editAsText().setBold(true);
          insertElementAt(techCell, curIdx++, h);
          var b = mBody.copy();
          var vStr = d.value.toString().trim().replace(/\.+$/, "") + ".";
          safeSetText(b, vStr, false);
          if (b.getType() == DocumentApp.ElementType.PARAGRAPH) b.asParagraph().editAsText().setBold(false);
          insertElementAt(techCell, curIdx++, b);
        }
      });
    }

    if (introCell) {
      if (page1.role && introCell.getNumChildren() > 0) {
        var hPara = introCell.getChild(0).asParagraph();
        var eTxt = hPara.getText();
        var wIdx = eTxt.toLowerCase().indexOf(" with ");
        var rTitle = page1.role.toLowerCase().replace(/(^\w|\s\w)/g, function(m) { return m.toUpperCase(); });
        if (wIdx !== -1) {
          var suf = page1.experience ? " with " + page1.experience + " years of experience." : eTxt.substring(wIdx);
          safeSetText(hPara, rTitle + suf, true); 
        } else { safeSetText(hPara, rTitle, true); }
      }
      if (page1.intro) {
        var eIntroIdx = (techCell === introCell) ? techCellStartIdx : (techCellContainerIdxInIntro !== -1 ? techCellContainerIdxInIntro : introCell.getNumChildren());
        var tPara = null;
        for (var i = eIntroIdx - 1; i > 0; i--) {
          var ch = introCell.getChild(i);
          if (getTextSafe(ch).trim() !== "") { if (!tPara) tPara = ch.copy(); }
          introCell.removeChild(ch);
        }
        if (!tPara) tPara = introCell.getChild(0).copy();
        var iPara = page1.intro.split(/\n\n+/).filter(function(b) { return b.trim().length > 0; });
        var insIdx = 1;
        iPara.forEach(function(text) {
            var nP = tPara.copy();
            safeSetText(nP, text.trim(), false);
            if (nP.getType() == DocumentApp.ElementType.PARAGRAPH) nP.asParagraph().editAsText().setBold(false);
            insertElementAt(introCell, insIdx++, nP);
        });
      }
    }

    var lSecs = [];
    var kHeaders = ["education", "language proficiency", "languages", "domains", "certifications", "certificates"];
    for (var i = 0; i < leftCell.getNumChildren(); i++) {
      var lbl = getTextSafe(leftCell.getChild(i)).toLowerCase().trim();
      var mHead = kHeaders.find(function(h) { return lbl.indexOf(h) === 0; });
      if (mHead) lSecs.push({type: mHead, idx: i});
    }
    lSecs.sort(function(a, b) { return b.idx - a.idx; });
    lSecs.forEach(function(s, index) {
      var eIdx = (index === 0) ? leftCell.getNumChildren() : lSecs[index - 1].idx;
      var jVal = null;
      if (s.type === "education") jVal = page1.education;
      else if (s.type === "language proficiency" || s.type === "languages") jVal = page1.languages;
      else if (s.type === "domains") { jVal = Array.isArray(page1.domains) ? page1.domains.join("\n") : (typeof page1.domains === 'string' ? page1.domains.replace(/,\s*/g, "\n") : page1.domains); }
      else if (s.type === "certifications" || s.type === "certificates") {
         var rC = page1.certifications || page1.certificates || (fullJsonData && fullJsonData.certifications) || (fullJsonData && fullJsonData.certificates);
         if (rC) jVal = Array.isArray(rC) ? rC.map(function(c) { return typeof c === 'object' ? c.name || c.title || c.certificate_name : c; }).join("\n\n") : String(rC).replace(/\n+/g, "\n\n");
      }
      if (jVal) {
        var hP = leftCell.getChild(s.idx).asParagraph();
        var fT = hP.getText();
        var le = fT.toLowerCase().indexOf(s.type) + s.type.length;
        if (fT.length > le && fT.substring(le).trim().length > 0) hP.editAsText().deleteText(le, fT.length - 1);
        var temP = null;
        for (var i = eIdx - 1; i > s.idx; i--) { 
            var c = leftCell.getChild(i);
            if (getTextSafe(c).trim() !== "") { temP = c.copy(); leftCell.removeChild(c); }
        }
        if (!temP) temP = leftCell.getChild(s.idx).copy();
        safeSetText(temP, jVal, false);
        if (temP.getType() == DocumentApp.ElementType.PARAGRAPH) temP.asParagraph().editAsText().setBold(false);
        insertElementAt(leftCell, s.idx + 1, temP);
      }
    });

    Logger.log("✅ Page 1 injected.");
  } catch (e) { Logger.log("ERROR injectPage1Data: " + e.message); throw e; }
}

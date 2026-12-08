function injectDataIntoCV(templateId, newFileName, jsonData) {
  var doc;
  
  if (jsonData.update_mode === true) {
    try {
      doc = DocumentApp.openById(templateId);
      Logger.log("🔄 Update Mode: Patching existing document " + templateId);
    } catch (e) {
      throw new Error("Access denied or ID invalid for template " + templateId);
    }
  } else {
    try {
      var file = DriveApp.getFileById(templateId);
      var copy = file.makeCopy(newFileName);
      doc = DocumentApp.openById(copy.getId());
      Logger.log("📄 Creation Mode: Created new copy " + doc.getId());
    } catch (e) {
      throw new Error("DriveApp Error for " + templateId + ": " + e.message);
    }
  }
  
  var body   = doc.getBody();
  var tables = body.getTables();

  // 1. Page 1 (Header, Intro, Left Column)
  if (jsonData.page1) injectPage1Data(body, jsonData.page1, jsonData); 

  // 2. Projects
  var projectsArray = jsonData.projects ? jsonData.projects : (jsonData.project_name ? [jsonData] : []);
  if (projectsArray.length > 0) {
    injectProjectData(body, projectsArray, jsonData);
  }

  // 3. Skills Matrix
  if (jsonData.skills_matrix) {
    injectSkillsMatrix(body, jsonData.skills_matrix, jsonData);
  }

  doc.saveAndClose();
  return "https://docs.google.com/document/d/" + doc.getId() + "/edit";
}

// FormHandler.gs – Google Apps Script backend for CV Request Form
// ---------------------------------------------------------------
// Entry point for the web app UI
function doGet(e) {
  return HtmlService.createHtmlOutputFromFile('Form')
      .setTitle('CV Request Form')
      .setSandboxMode(HtmlService.SandboxMode.IFRAME);
}

/** Helper to include other HTML files if needed */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ---------------------------------------------------------------
// Webhook URL – replace with your actual incoming‑webhook URL
const CHAT_WEBHOOK_URL = "https://chat.googleapis.com/v1/spaces/AAQA_Mpfrh4/messages?key=AIzaSyDdI0hCZtE6vySjMm-WEfRq3CPzqKqqsHI&token=nuirbWL9Ulz0eFlGOTXeb6WKA1X1yivzs6bqwMttClc";

/**
 * Sends a message to Google Chat via the incoming webhook.
 * @param {string} text  Message text (plain or markdown) to post.
 */
function postToChat(text, threadKey) {
  var payload = {text: text};
  if (threadKey) {
    payload.threadKey = threadKey; // ensures message appears in the same thread
  }
  var options = {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify(payload)
  };
  try {
    var response = UrlFetchApp.fetch(CHAT_WEBHOOK_URL, options);
    // Optionally log response for debugging
    Logger.log('Chat webhook response: ' + response.getContentText());
  } catch (e) {
    Logger.log('Error posting to chat: ' + e.toString());
  }
}

/**
 * Handles form submission from the HTML UI.
 * @param {Object} formObj The object sent from google.script.run
 * @return {string} Confirmation message.
 */
function processForm(formObj) {
  // Build JSON according to the existing pipeline expectations (without using Sheets)
  var json = {
    instructions: formObj.instructions || '',
    requirements: formObj.requirements || '',
    thread_id: formObj.thread_id || '',
    cvs: []
  };

  var candidateCount = parseInt(formObj.candidateCount) || 0;
  for (var i = 1; i <= candidateCount; i++) {
    var candidate = {
      role: formObj['role_' + i] || '',
      experience: formObj['exp_' + i] || '',
      title: formObj['title_' + i] || '',
      projects_count: formObj['projects_count_' + i] || '',
      project_description: formObj['project_description_' + i] || '',
      languages: formObj['languages_' + i] || '',
      mentoring: (formObj['mentoring_' + i] || '').toLowerCase() === 'yes',
      architect: (formObj['architect_' + i] || '').toLowerCase() === 'yes',
      lead: (formObj['lead_' + i] || '').toLowerCase() === 'yes',
      candidate_instructions: formObj['candidate_instructions_' + i] || '',
      cv_link: formObj['cv_link_' + i] || ''
    };
    json.cvs.push(candidate);
  }

  // Send a nicely formatted message to the specified Google Chat thread
  var chatMessage = buildChatMessage(json);
  postToChat(chatMessage, json.thread_id);

  return '✅ Request sent to Google Chat.';
}

  




/**
 * Formats a friendly Chat message from the submitted JSON.
 * @param {Object} data The full request object (same shape as posted to the sheet).
 * @return {string} Markdown‑styled message.
 */
function buildChatMessage(data) {
  var lines = [];
  lines.push('*📝 New CV request received*');
  lines.push('**Thread ID:** ' + (data.thread_id || '—'));
  lines.push('**Instructions:** ' + (data.instructions || '—'));
  lines.push('**Requirements:** ' + (data.requirements || '—'));
  lines.push('**Candidates:**');
  data.cvs.forEach(function(c, idx) {
    var num = idx + 1;
    lines.push(' - *Candidate ' + num + '*');
    lines.push('   • Role: ' + c.role);
    lines.push('   • Experience: ' + c.experience);
    lines.push('   • Title: ' + c.title);
    lines.push('   • Projects: ' + c.projects_count);
    if (c.project_description) lines.push('   • Description: ' + c.project_description);
    lines.push('   • Languages: ' + c.languages);
    lines.push('   • Mentoring: ' + (c.mentoring ? 'yes' : 'no'));
    lines.push('   • Architect: ' + (c.architect ? 'yes' : 'no'));
    lines.push('   • Lead: ' + (c.lead ? 'yes' : 'no'));
    if (c.candidate_instructions) lines.push('   • Notes: ' + c.candidate_instructions);
  });
  return lines.join('\n');
}

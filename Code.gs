const SPREADSHEET_NAME = 'Faculty Academic Activities Responses';
const SHEET_NAME = 'Faculty Responses';

const FACULTY = [
  {name:'AMOD KUMAR TIWARI', father:'R.B. TIWARI', dob:'1974-09-12'},
  {name:'ANURAG SEWAK', father:'DESMOND SEWAK', dob:'1978-12-05'},
  {name:'ARVIND KUMAR TIWARI', father:'RAJ KISHORE TIWARI', dob:'1979-12-07'},
  {name:'ASHISH RANJAN MISHRA', father:'SHAILENDRA KUMAR MISHRA', dob:'1992-07-20'},
  {name:'BHAVANA ARORA', father:'NARESH ARORA', dob:'1981-01-05'},
  {name:'DEEPAK SIGROHA', father:'ZILE SINGH', dob:'1989-11-14'},
  {name:'DEVENDRA KUMAR TRIPATHI', father:'VIDYAPATI TRIPATHI', dob:'1970-08-02'},
  {name:'HARISH Chandra UPADHYAY', father:'J.P. UPADHYAY', dob:'1980-08-20'},
  {name:'HIMANSHU KATIYAR', father:'SUNITA KATIYAR', dob:'1978-11-24'},
  {name:'KALPANA SINGH', father:'HARI KARAN SINGH', dob:'1990-09-23'},
  {name:'MAINEJAR YADAV', father:'RAJ BALI YADAV', dob:'1985-10-12'},
  {name:'PAPPU KUMAR VERMA', father:'RAJENDRA PRASAD', dob:'1987-07-28'},
  {name:'PRASHANT PANDEY', father:'VIJAY KUMAR PANDEY', dob:'1989-04-05'},
  {name:'RAM ISHWAR VAIS', father:'RADHEY SHYAM VAIS', dob:'1990-08-13'},
  {name:'RAVI PRATAP SINGH', father:'DAROGA SINGH', dob:'1986-08-21'},
  {name:'SIKANDAR', father:'RAM SUNDAR', dob:'1987-02-10'},
  {name:'UMESH KUMAR GUPTA', father:'SHIVNARAYAN GUPTA', dob:'1984-09-03'},
  {name:'VIKAS TIWARI', father:'ASHOK KUMAR TIWARI', dob:'1982-02-08'}
];

const QUESTIONS = [
  'PhD Completed by Faculty',
  'FDP/Conferences Organized',
  'FDP/Conferences Attended',
  'PhD Students Guided (Awarded)',
  'Patents Published',
  'Patents Granted',
  'SCI Papers',
  'Non-SCI Papers / Scopus',
  'Published Book Chapters',
  'GATE Qualified',
  'Students Placed',
  'Placed in Govt./PSU',
  'IEEE Student Branch',
  'Internship',
  'Industry Visit',
  'IEEE Student Branch Details'
];

const NUMERIC_QUESTIONS = QUESTIONS.filter(
  q => q !== 'IEEE Student Branch' && q !== 'IEEE Student Branch Details'
);

/**
 * Apps Script hosting: serves the form.
 * GitHub Pages: requests public faculty-name data as JSONP.
 */
function doGet(e) {
  const action = e && e.parameter ? e.parameter.action : '';

  if (action === 'getFacultyNames') {
    const callback = String(e.parameter.callback || '');
    if (!/^[A-Za-z_$][0-9A-Za-z_$\.]*$/.test(callback)) {
      return ContentService
        .createTextOutput('Invalid callback')
        .setMimeType(ContentService.MimeType.TEXT);
    }

    const result = {
      names: FACULTY.map(f => f.name),
      fathers: FACULTY.map(f => f.father)
    };

    return ContentService
      .createTextOutput(callback + '(' + JSON.stringify(result) + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Faculty Academic Data Collection')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/**
 * GitHub Pages submits URL-encoded POST requests to this endpoint.
 * The response posts a result message back to the hidden iframe's parent page.
 */
function doPost(e) {
  let requestId = '';
  let result;

  try {
    const action = String((e && e.parameter && e.parameter.action) || '');
    const payloadText = String((e && e.parameter && e.parameter.payload) || '{}');
    const data = JSON.parse(payloadText);
    requestId = String(data.requestId || '');

    if (action === 'verifyDOB') {
      checkFacultyDOB(data.type, data.selectedName, data.dob);
      result = {success: true, message: 'DOB verified successfully.'};
    } else if (action === 'submitFacultyData') {
      result = submitFacultyData(data);
    } else {
      throw new Error('Invalid request.');
    }
  } catch (err) {
    result = {success: false, message: safeErrorMessage_(err)};
  }

  const message = JSON.stringify({
    channel: 'faculty-app-response',
    requestId: requestId,
    result: result
  }).replace(/</g, '\\u003c');

  const html = '<!doctype html><html><body><script>' +
    'window.parent.postMessage(' + message + ', "*");' +
    '<\/script></body></html>';

  return HtmlService.createHtmlOutput(html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function safeErrorMessage_(err) {
  return err && err.message ? String(err.message) : 'The request could not be completed.';
}

function getFacultyNames() {
  return {
    names: FACULTY.map(f => f.name),
    fathers: FACULTY.map(f => f.father),
    questions: QUESTIONS
  };
}

function checkFacultyDOB(type, selectedName, dob) {
  if (!['NAME', 'FATHER'].includes(String(type || ''))) {
    throw new Error('Invalid selection type.');
  }

  const faculty = FACULTY.find(f =>
    (type === 'NAME' ? f.name : f.father) === String(selectedName || '')
  );

  if (!faculty || faculty.dob !== String(dob || '')) {
    throw new Error('Incorrect Date of Birth. Please check and try again.');
  }

  return {success: true, message: 'DOB verified successfully.'};
}

function getSpreadsheet() {
  const properties = PropertiesService.getScriptProperties();
  let id = properties.getProperty('SPREADSHEET_ID');
  let ss;

  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    properties.setProperty('SPREADSHEET_ID', ss.getId());
  }

  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName(SHEET_NAME);
  }

  const headers = [
    'Timestamp',
    'Mobile Number',
    'Selection Type',
    'Faculty Name',
    'Date of Birth',
    ...QUESTIONS
  ];

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  } else {
    // Preserve older response sheets and add any newly introduced columns at the end.
    const existingHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1))
      .getDisplayValues()[0];
    headers.forEach(header => {
      if (!existingHeaders.includes(header)) {
        sheet.getRange(1, sheet.getLastColumn() + 1).setValue(header);
        existingHeaders.push(header);
      }
    });
  }

  return ss;
}

function submitFacultyData(data) {
  if (!data) throw new Error('No data received.');

  const mobile = String(data.mobile || '').trim();
  const type = String(data.type || '').trim();
  const selectedName = String(data.selectedName || '').trim();
  const dob = String(data.dob || '').trim();

  if (!/^[6-9]\d{9}$/.test(mobile)) {
    throw new Error('Please enter a valid 10-digit Indian mobile number.');
  }

  const faculty = FACULTY.find(f =>
    (type === 'NAME' ? f.name : type === 'FATHER' ? f.father : '') === selectedName
  );

  if (!faculty) throw new Error('Please select a valid faculty name.');
  if (faculty.dob !== dob) throw new Error('Incorrect Date of Birth. Please verify again.');

  const responses = data.responses || {};

  NUMERIC_QUESTIONS.forEach(q => {
    const value = String(responses[q] == null ? '' : responses[q]).trim();
    if (value !== '' && !/^\d+$/.test(value)) {
      throw new Error('Enter a non-negative whole number for: ' + q);
    }
  });

  const ieee = String(responses['IEEE Student Branch'] || '').trim();
  if (ieee && !['Yes', 'No'].includes(ieee)) {
    throw new Error('Please select Yes or No for IEEE Student Branch.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSpreadsheet().getSheetByName(SHEET_NAME);
    const row = [
      new Date(),
      mobile,
      type === 'NAME' ? 'NAME' : "FATHER'S NAME",
      faculty.name,
      dob,
      ...QUESTIONS.map(q => String(responses[q] == null ? '' : responses[q]).trim())
    ];
    sheet.appendRow(row);

    return {
      success: true,
      message: 'Your faculty data has been submitted successfully.'
    };
  } finally {
    lock.releaseLock();
  }
}

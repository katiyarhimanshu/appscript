const SPREADSHEET_NAME = 'Faculty Academic Activities Responses';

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
  'Industry Visit'
];
'IEEE Student Branch Details'
function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('Faculty Academic Data Collection')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getFacultyNames() {
  return {
    names: FACULTY.map(f => f.name),
    fathers: FACULTY.map(f => f.father),
    questions: QUESTIONS
  };
}

function getSpreadsheet() {
  const properties = PropertiesService.getScriptProperties();
  let id = properties.getProperty('SPREADSHEET_ID');

  if (id) {
    return SpreadsheetApp.openById(id);
  }

  const ss = SpreadsheetApp.create(SPREADSHEET_NAME);
  const sheet = ss.getSheets()[0];
  sheet.setName('Faculty Responses');

  sheet.appendRow([
    'Timestamp',
    'Mobile Number',
    'Selection Type',
    'Faculty Name',
    'Date of Birth',
    ...QUESTIONS
  ]);

  properties.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

function submitFacultyData(data) {
  if (!data) throw new Error('No data received.');

  const mobile = String(data.mobile || '').trim();
  const type = String(data.type || '').trim();
  const selectedName = String(data.selectedName || '').trim();
  const dob = String(data.dob || '').trim();

  if (!/^[6-9]\d{9}$/.test(mobile)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }

  if (!['NAME', 'FATHER'].includes(type)) {
    throw new Error('Invalid name selection.');
  }

  const faculty = FACULTY.find(f =>
    (type === 'NAME' ? f.name : f.father) === selectedName
  );

  if (!faculty) {
    throw new Error('Please select a valid faculty name.');
  }

  // Verify DOB on the server
  if (dob !== faculty.dob) {
    throw new Error('Incorrect Date of Birth. Please try again.');
  }

  const responses = data.responses || {};

  QUESTIONS.forEach(q => {
    const value = String(responses[q] ?? '').trim();

    if (value && q !== 'IEEE Student Branch' && !/^\d+$/.test(value)) {
      throw new Error('Enter a valid non-negative whole number for: ' + q);
    }

    if (q === 'IEEE Student Branch' &&
        value && !['Yes', 'No'].includes(value)) {
      throw new Error('Invalid IEEE Student Branch response.');
    }
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSpreadsheet().getSheetByName('Faculty Responses');

    sheet.appendRow([
      new Date(),
      mobile,
      type === 'NAME' ? 'NAME' : "FATHER'S NAME",
      faculty.name,
      dob,
      ...QUESTIONS.map(q => String(responses[q] ?? '').trim())
    ]);

    return {
      success: true,
      message: 'Your faculty data has been submitted successfully.'
    };

  } finally {
    lock.releaseLock();
  }
}

function checkFacultyDOB(type, selectedName, dob) {

  if (!['NAME', 'FATHER'].includes(type)) {
    throw new Error('Invalid selection.');
  }

  const faculty = FACULTY.find(f =>
    (type === 'NAME' ? f.name : f.father) === selectedName
  );

  if (!faculty || faculty.dob !== dob) {
    throw new Error('Incorrect Date of Birth. Please try again.');
  }

  return {success: true};
}

/**
 * 313 Member Password Reset — Sheet utility v1.0
 * Works with Code.gs helpers: CFG, getSheetObjects, normalizeMemberPhone,
 * truthy, validateMemberPassword, and setMemberPassword.
 *
 * Install once by running installMemberPasswordResetMenu() from Apps Script.
 * Then reload the linked Google Sheet and use:
 * مدیریت اعضا > بازنشانی گذرواژه عضو
 */

function installMemberPasswordResetMenu() {
  var spreadsheet = SpreadsheetApp.openById(CFG.SPREADSHEET_ID);
  var triggers = ScriptApp.getProjectTriggers();
  var exists = triggers.some(function(trigger) {
    return trigger.getHandlerFunction() === 'addMemberPasswordResetMenu_';
  });

  if (!exists) {
    ScriptApp.newTrigger('addMemberPasswordResetMenu_')
      .forSpreadsheet(spreadsheet)
      .onOpen()
      .create();
  }

  Logger.log('منوی بازنشانی گذرواژه نصب شد. فایل Google Sheets را دوباره بارگذاری کن.');
}

function addMemberPasswordResetMenu_() {
  SpreadsheetApp.getUi()
    .createMenu('مدیریت اعضا')
    .addItem('بازنشانی گذرواژه عضو', 'resetMemberPasswordFromSheet_')
    .addToUi();
}

function resetMemberPasswordFromSheet_() {
  var ui = SpreadsheetApp.getUi();

  var phonePrompt = ui.prompt(
    'بازنشانی گذرواژه عضو',
    'شماره همراه عضو را وارد کن:',
    ui.ButtonSet.OK_CANCEL
  );
  if (phonePrompt.getSelectedButton() !== ui.Button.OK) return;

  var phone = normalizeMemberPhone(phonePrompt.getResponseText());
  if (!/^09\\d{9}$/.test(phone)) {
    ui.alert('شماره همراه معتبر نیست. شماره را با ۰۹ وارد کن.');
    return;
  }

  var matches = getSheetObjects('اعضا').filter(function(member) {
    return normalizeMemberPhone(member.phone) === phone;
  });

  if (matches.length === 0) {
    ui.alert('هیچ عضوی با این شماره همراه پیدا نشد.');
    return;
  }
  if (matches.length > 1) {
    ui.alert('برای این شماره چند حساب پیدا شد. ابتدا موارد تکراری را بررسی کن؛ هیچ رمزی تغییر نکرد.');
    return;
  }

  var member = matches[0];
  if (!truthy(member.active) ||
      String(member.approvalStatus || '').toLowerCase() === 'pending' ||
      String(member.approvalStatus || '').toLowerCase() === 'rejected') {
    ui.alert('حساب این عضو فعال و تأییدشده نیست. ابتدا وضعیت عضویت را بررسی کن؛ هیچ رمزی تغییر نکرد.');
    return;
  }

  var memberName = String(member.name || [member.firstName, member.lastName].filter(Boolean).join(' ') || 'بدون نام');
  var confirm = ui.alert(
    'تأیید هویت حساب',
    'قرار است گذرواژه این حساب بازنشانی شود:\n' +
      'نام: ' + memberName + '\n' +
      'شماره: ' + phone + '\n\n' +
      'آیا مطمئنی حساب درست را انتخاب کرده‌ای؟',
    ui.ButtonSet.YES_NO
  );
  if (confirm !== ui.Button.YES) return;

  var passwordPrompt = ui.prompt(
    'گذرواژه جدید',
    'یک گذرواژه موقت با حداقل ۸ نویسه وارد کن. این مقدار در شیت ذخیره نمی‌شود:',
    ui.ButtonSet.OK_CANCEL
  );
  if (passwordPrompt.getSelectedButton() !== ui.Button.OK) return;

  var newPassword = passwordPrompt.getResponseText();
  try {
    validateMemberPassword(newPassword);
    setMemberPassword(member.id, newPassword);
    ui.alert(
      'انجام شد',
      'گذرواژه حساب «' + memberName + '» با موفقیت بازنشانی شد.\n' +
        'گذرواژه را از راه امن به خود عضو تحویل بده و از او بخواه بعداً آن را تغییر دهد.',
      ui.ButtonSet.OK
    );
  } catch (error) {
    ui.alert('بازنشانی انجام نشد: ' + String(error && error.message || error));
  }
}

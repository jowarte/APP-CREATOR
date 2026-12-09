const fs = require('fs');
const html = fs.readFileSync('views/admin.html', 'utf8');
const ids = [
  'settingBrandPrefix', 'settingBrandSuffix', 'settingContactWhatsapp',
  'settingAnnouncementBar', 'settingHeroBadge', 'settingHeroTitle',
  'settingHeroSubtitle', 'settingHeroCtaText', 'settingHeroSubtext',
  'settingHeroNotice', 'settingStat1Value', 'settingStat1Label',
  'settingStat2Value', 'settingStat2Label', 'settingStat3Value',
  'settingStat3Label', 'vslTypeUpload', 'vslAspectRatio',
  'vslMobileDifferentVideo', 'vslMobileTypeUpload', 'vslMobileVideoUrl',
  'vslDelayTrigger', 'vslYoutubeUrl', 'vslUploadedVideoUrl',
  'vslBadge', 'vslTitle', 'vslDurationLabel', 'vslDescription',
  'vslVideoFitting', 'vslPosterImage', 'vslDelayEnabled',
  'vslDelayMinutes', 'vslDelaySeconds', 'vslDelayRememberVisitor'
];
for (const id of ids) {
  const hasId = html.includes('id="' + id + '"');
  const hasName = html.includes('name="' + id + '"');
  if (!hasId && !hasName) {
    console.log('MISSING:', id);
  }
}
console.log('Check finished.');

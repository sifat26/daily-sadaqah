const fs = require('fs');
const s = fs.readFileSync('prisma/schema.prisma', 'utf8');
const blocks = s.match(/enum [A-Za-z]+ \{[\s\S]*?\n\}/g) || [];
console.log(blocks.join('\n\n'));
for (const m of ['HelpRequest', 'DailySadaqahPreference', 'NotificationPreference', 'DonationProject']) {
  const hit = s.match(new RegExp('model ' + m + ' \\{[\\s\\S]*?\\n\\}'));
  console.log('=== ' + m + '\n' + (hit ? hit[0] : 'NOT FOUND'));
}

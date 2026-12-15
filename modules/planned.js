const p=(id,name,icon,desc,step)=>({id,name,icon,desc,planned:true,step,render(el){el.innerHTML=`<div class="card"><h2>${name}</h2><p>${desc}</p><p class="m">Planned for ${step}.</p></div>`}});
export default [
  p('attendance','Attendance','📋','Check in and out, plus ACTIV and BIRS imports.','the attendance step'),
  p('members','Members and skills','👥','Roster by Member ID, derived skills and qualification expiry (the Import Lab, built in).','the members step'),
  p('assets','Assets and cylinders','🔖','Barcode, QR and NFC scanning, with a BA cylinder lifecycle preset.','the asset scanning step'),
  p('crew','Crew assignment','🧑‍🚒','Events, availability and seat assignment.','the crew assignment port'),
  p('onboarding','Onboarding','🆕','Configurable onboarding and offboarding workflows.','the workflow port')
];

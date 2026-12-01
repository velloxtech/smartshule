/** Transcribed from Grace Seeds School PCI Integration Matrix – 2027 (sections 2–8). */
export const PCI_MATRIX_REFERENCE='GRACE_SEEDS_PCI_2027' as const;
export const PCI_MATRIX_URL='/documents/grace-seeds-pci-integration-matrix-2027.pdf';
const grades=['PLAYGROUP','PP1','PP2','GRADE_1','GRADE_2','GRADE_3','GRADE_4','GRADE_5'];
const entry=(code:string,name:string,focus:string,terms:string[],classFocus:string[])=>({code,name,focus,terms,grades:Object.fromEntries(grades.map((grade,index)=>[grade,classFocus[index]]))});
export const PCI_MATRIX=[
 entry('PCI_01','Global Citizenship','Peace, rights, integrity, patriotism, inclusion and social cohesion',
 ['Respect, identity and peaceful coexistence',"Children’s rights, responsibility and inclusion",'Patriotism, integrity and unity'],
 ['Playing together','Sharing and respecting others','Respecting differences and following rules','Respect and kindness','Peaceful coexistence','Rights, responsibilities and unity','Human rights and responsibilities','Citizenship, integrity and social cohesion']),
 entry('PCI_02','Health Education','Hygiene, nutrition, disease prevention, sanitation and healthy living',
 ['Personal hygiene and sanitation','Nutrition, physical fitness and disease prevention','Safety, healthy habits and wellbeing'],
 ['Washing hands','Keeping the body clean','Healthy eating and sanitation','Personal hygiene','Food and nutrition','Disease prevention and sanitation','Healthy lifestyle and disease prevention','Age-appropriate health awareness, nutrition and prevention']),
 entry('PCI_03','Life Skills and Values Education','Self-awareness, communication, decision-making, relationships and values',
 ['Self-awareness, confidence and sharing','Communication, teamwork and problem-solving','Decision-making, responsibility and self-discipline'],
 ['Expressing feelings','Taking turns','Confidence, honesty and cooperation','Sharing and honesty','Communication and teamwork','Problem-solving and decision-making','Conflict resolution and empathy','Leadership, critical thinking and responsible decisions']),
 entry('PCI_04','Education for Sustainable Development (ESD)','Environmental care, safety, financial literacy and sustainability',
 ['Clean environment and waste management','Water conservation, gardening and tree planting','Financial literacy, safety and disaster preparedness'],
 ['Keeping play area clean','Sorting waste','Planting and caring for seedlings','Clean classroom','Waste separation','Gardening and water conservation','Environmental conservation','Sustainability and financial literacy']),
 entry('PCI_05','Learner Support Programmes','Guidance, counselling, mentorship, clubs, sports and talent development',
 ['Orientation, mentorship and belonging','Guidance, talent development and peer support','Career awareness, transition and wellbeing'],
 ['Guided play','Storytelling and encouragement','Group activities and talent discovery','Positive behaviour','Peer support','Mentorship and talent development','Peer mentorship and guidance','Career awareness and leadership development']),
 entry('PCI_06','Community Service Learning and Parental Engagement','Community participation, service projects and parent involvement',
 ['Family participation and school-community relationships','Community clean-up and environmental projects','Community presentations, reflection and parental engagement'],
 ['Family participation','Helping at home','Family and school environmental activities','Helping at home','School cleanliness projects','Community participation projects','Community environmental projects','Learner-led community service projects']),
];
export const PCI_LEARNING_AREA_GUIDANCE=[
 {names:['english'],guidance:'Stories about honesty, peace, respect and responsible behaviour'},
 {names:['kiswahili'],guidance:'Mazungumzo kuhusu usafi, umoja, heshima na amani'},
 {names:['mathematics','maths'],guidance:'Money management, budgeting, sharing and practical financial literacy'},
 {names:['environmental activities'],guidance:'Hygiene, sanitation, environmental protection and safety'},
 {names:['science and technology'],guidance:'Disease prevention, healthy living and environmental conservation'},
 {names:['agriculture and nutrition'],guidance:'Food production, nutrition, gardening and sustainability'},
 {names:['social studies'],guidance:'Citizenship, human rights, peace, culture and community responsibility'},
 {names:['cre','christian religious education'],guidance:'Integrity, love, forgiveness, compassion and stewardship'},
 {names:['creative activities'],guidance:'Posters, songs, drama and artwork promoting positive values'},
 {names:['physical education'],guidance:'Teamwork, discipline, fair play and healthy living'},
 {names:['indigenous language'],guidance:'Cultural identity, respect and community values'},
];
export const pciAreaGuidance=(name:string)=>PCI_LEARNING_AREA_GUIDANCE.find(area=>area.names.includes(name.trim().toLowerCase()))?.guidance;
export const PCI_ASSESSMENT_AREAS=[
 ['Knowledge','Learner understands the issue','Oral questions / short response'],
 ['Participation','Learner participates in activities','Observation checklist'],
 ['Attitudes','Learner demonstrates positive attitudes','Teacher observation'],
 ['Practical skills','Learner applies knowledge','Practical task / demonstration'],
 ['Collaboration','Learner works with others','Group activity record'],
 ['Responsibility','Learner demonstrates responsible behaviour','Behaviour record'],
 ['Community involvement','Learner contributes to community activities','Project report / reflection'],
];
export const pciCategoryName=(code:string)=>PCI_MATRIX.find(category=>category.code===code)?.name||code;

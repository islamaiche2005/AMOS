const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.wilaya.findFirst().then(w => console.log(w)).catch(console.error).finally(()=>p.$disconnect());

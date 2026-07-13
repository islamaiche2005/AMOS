async function main() {
  console.log('🌱 Seeding AMOS database...');
  // Phase 2: Seed subscription plans
  // Phase 2: Seed all 58 Algerian wilayas
  // Phase 2: Seed default super admin
  console.log('✅ Seeding complete.');
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  });

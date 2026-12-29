process.env.ADHAR_ENV_FILE = '.env.demo.local';
process.env.ENABLE_ADHAR_DEMO_SEED = 'true';
await import('./seedDemoCatalogue.js');

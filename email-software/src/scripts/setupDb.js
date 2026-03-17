// Skript: Datenbank-Schema in Supabase einrichten
// Verwendung: node src/scripts/setupDb.js

import 'dotenv/config';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { supabase } from '../supabase.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, '../../../supabase/schema.sql');

console.log('🗄️  Supabase Datenbank einrichten...');
console.log('\nHinweis: Bitte führe das SQL-Schema manuell in der Supabase Dashboard');
console.log('unter SQL Editor aus:');
console.log(`\nDatei: ${schemaPath}`);
console.log('\nOder kopiere den Inhalt hier:');
console.log('─'.repeat(60));

try {
  const schema = readFileSync(schemaPath, 'utf-8');
  console.log(schema);
  console.log('─'.repeat(60));
  console.log('\n✅ Schema angezeigt. Bitte in Supabase SQL Editor ausführen.');
} catch (err) {
  console.error('❌ Schema-Datei nicht gefunden:', err.message);
}

// Verbindung testen
console.log('\n🔌 Teste Supabase-Verbindung...');
try {
  const { error } = await supabase.from('subscribers').select('count').limit(1);
  if (error && error.code !== '42P01') {
    throw error;
  }
  if (error?.code === '42P01') {
    console.log('⚠️  Tabellen noch nicht erstellt. Bitte erst Schema ausführen.');
  } else {
    console.log('✅ Verbindung erfolgreich! Tabellen sind vorhanden.');
  }
} catch (err) {
  console.error('❌ Verbindungsfehler:', err.message);
  console.log('Prüfe SUPABASE_URL und SUPABASE_SERVICE_KEY in .env');
}

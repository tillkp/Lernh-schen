# Lernhäschen für Familien

Auf dem Startbildschirm Englisch, Französisch oder Latein wählen. „Liste oder Foto hinzufügen“ öffnet den Import. Als Kapitel beispielsweise Buch, Band und Unit angeben. CSV, TSV oder TXT in UTF-8 mit zwei Spalten verwenden. Die Vorlage enthält eine Beispielzeile zum Ersetzen. Bei Semikolon als Trennzeichen mehrere Übersetzungen in Anführungszeichen einschließen. Nur eigene oder zur privaten Verwendung freigegebene Listen laden. OCR-Ergebnis prüfen. Fotos bleiben lokal.

## Wochenchallenge

Im ersten Profil unter Wochenchallenge ein Tier wählen, Duell starten und den Code privat weitergeben. Im zweiten Profil ein anderes Tier und „Mit Duellcode beitreten“ wählen. Lokale Duelle gelten im selben Browser. Je richtiger Antwort gibt es einen Punkt, höchstens zehn täglich über alle Sprachen. Gleichstand teilt den Wanderpokal. Der Montag startet eine neue Woche. Der Wettbewerb beruht auf Vertrauen, auch wiederholte Karten zählen. Abzeichen bleiben in der Sammlung. Alte Lernstände vor dem Update zählen weiter für die Gesamtstatistik. Eine rückwirkende Wochenwertung ist daraus nicht möglich.

## Sicherheit

Unter Profil & Familie den lokalen Rettungscode einrichten und bei den Eltern privat aufbewahren. Gilt nur für dieses Geräteprofil. Bei vergessenem Passwort den Namen wählen, dann „Passwort vergessen?“. Beim Passwortwechsel bleiben bisherige Sicherungen mit dem alten Passwort geschützt. Regelmäßig eine verschlüsselte Kopie herunterladen. Browserdaten nicht löschen. Geräte sperren, keine Klarnamen verwenden. Sicherungen können auch Zugangscodes enthalten. Sicherungsimport stellt den Lernstand inklusive Abzeichen wieder her, keine Freigaben. Bei Gerätewechsel Cloud-Profil über Gerätecode holen, sofern aktiviert.

## Optionales Backend

Ohne Endpoint bleiben Profile und Duelle lokal. Zur Aktivierung ein eigenes Supabase-Free-Projekt vorzugsweise in der EU verwenden. Die Abrechnung und aktuellen Freigrenzen prüfen, keine kostenpflichtigen Optionen aktivieren. Anbieter können kostenlose Projekte pausieren und technische Metadaten wie IP-Adressen verarbeiten. Verarbeitung mit den Erziehungsberechtigten abstimmen.

1. Im leeren Projekt supabase/migration.sql anwenden. Mit der Supabase CLI aus diesem Verzeichnis das Projekt verknüpfen. Ein zufälliges Geheimnis mit mindestens 32 zufälligen Bytes im Passwortmanager erzeugen und im Supabase-Dashboard als Edge Function Secret BUNNY_SETUP setzen. Nur Eltern behalten diesen Einrichtungscode. Keine Zugangsdaten ins Repository schreiben.
2. Mit supabase functions deploy family die Funktion bereitstellen. JWT ist bewusst deaktiviert. Die Funktion prüft pro Dokument zufällige Zugriffsrechte, nur der Elterncode legt neue Dokumente an. Der serverseitige Dienstschlüssel bleibt im Funktionsprozess. Ausschließlich die HTTPS-Funktionsadresse in web/cloud.js unter endpoint setzen und nur deren Origin in web/index.html unter connect-src ergänzen. GitHub Pages veröffentlicht nach dem Commit auf main.
3. Mit leeren Testprofilen eine Synchronisierung, ein Duell und eine Familienliste prüfen. Danach pro Profil unter Geräte & Sicherung freiwillig einschalten. Ein lokales Duell vor dem Wechsel verlassen und ein neues gemeinsames Duell starten. Für den Beitritt auf einem zweiten Gerät nur den Gerätecode des eigenen Profils nutzen. Passwörter bleiben gerätespezifisch. Der Lesecode gibt nur die Liste frei. Duellcodes gewähren beiden Personen Schreibzugriff auf die Wertung. Elterncode ausschließlich auf vertrauenswürdigen Geräten eingeben. Keine Codes in URLs oder Nachrichten an Dritte einbetten.
4. Die Datenbank bewahrt den aktuellen und den vorherigen verschlüsselten Stand. Abgleich beim Öffnen, Speichern und bei Rückkehr zum Startmenü aus dem Hintergrund. Parallel geänderte Stände manuell unter Versionen prüfen. Keine automatische Zusammenführung. Vor dem Ersetzen beide Geräte lokal sichern. Getrennte Backups bleiben wichtig. Beim Löschen zuerst Duell verlassen, Listenfreigabe beenden und zentrale Profilkopie löschen, dann lokale Kopien und Backups auf allen Geräten entfernen.

## Tests

npm ci --ignore-scripts und bash build.sh in einer frischen Kopie. Für tests/test.py zuerst npm ci --prefix tests und node tests/server.mjs starten. Das lokale PostgreSQL läuft im Speicher und verwendet die Migration und den HTTP-Handler mit Testwerten. Für tests/languages.py die gebaute Seite mit python -m http.server 8783 --bind 127.0.0.1 -d dist bereitstellen. Beide Browserprüfungen benötigen Python, Playwright, Pillow und Chromium.

# Kalėdinis teniso turnyras
Nepriklausoma ankstesnio kalėdinio rato versija. Turnyro būsena laikoma „Google Apps Script“ pusėje, ne nuorodoje. Porų vardai nesaugomi „GitHub“.
1. Asmeninėje Andrejaus „Google“ paskyroje sukurti atskirą „Apps Script“ projektą. Įdėti Code.gs ir Index.html (HTML failo vardas „Index“).
2. Vykdyti installNotificationRetry_ iš redaktoriaus, suteikti siuntimo ir periodinio bandymo leidimus. Testuoti tik su bandomais vardais ir savo adresu.
3. Deploy → New deployment → Web app → Execute as: Me (andrej.spilevoj@gmail.com) → Who has access: Anyone. Pasidalinti tik /exec nuoroda. [Google diegimo instrukcija](https://developers.google.com/apps-script/guides/web).
4. Organizatorius patvirtina adresą 6 skaitmenų kodu, įveda poras ir kiekvienai persiunčia tik jai skirtą nuorodą; organizatoriaus nuorodą laiko privačiai. Visos nuorodos galioja 30 dienų.
Poros mato visus rato numerius, bet ne kitų porų rezultatus. Numeris išsaugomas prieš animaciją. Organizatorius gauna tik vieną suvestinę per naują rezultatą įprasto siuntimo atveju; nepavykus išsiųsti, išbandomas pakartotinas siuntimas iki turnyro duomenų galiojimo pabaigos. Esant neaiškiam daliniam siuntimo sutrikimui, gali ateiti dublikatas.
Vietinis testas su imituotomis „Google“ paslaugomis: node test.cjs. Produkciniai kodai, laiškai ir /exec dar nepatikrinti.

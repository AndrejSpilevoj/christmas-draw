# Kalėdinis teniso turnyras
Nepriklausoma ankstesnio kalėdinio rato versija. Turnyro būsena laikoma „Google Apps Script“ pusėje, ne nuorodoje. Porų vardai nesaugomi „GitHub“.
1. Asmeninėje Andrejaus „Google“ paskyroje sukurti atskirą „Apps Script“ projektą. Įdėti Code.gs ir Index.html (HTML failo vardas „Index“).
2. Vykdyti installNotificationRetry_ iš redaktoriaus, suteikti siuntimo ir periodinio bandymo leidimus. Testuoti tik su bandomais vardais ir savo adresu.
3. Deploy → New deployment → Web app → Execute as: Me (andrej.spilevoj@gmail.com) → Who has access: Anyone. Pasidalinti tik /exec nuoroda. [Google diegimo instrukcija](https://developers.google.com/apps-script/guides/web).
4. Organizatorius patvirtina adresą 6 skaitmenų kodu, įveda poras ir kiekvienai persiunčia tik jai skirtą nuorodą. Sukūrus turnyrą, privati organizatoriaus nuoroda išsiunčiama patvirtintu adresu. Visos nuorodos galioja 30 dienų.
Poros mato visus rato numerius, bet ne kitų porų rezultatus. Numeris išsaugomas prieš animaciją. Kai paskutinė pora ištraukia numerį, organizatoriui išsiunčiama viena galutinė eilės lentelė, surikiuota pagal numerį. Po tarpinių sukimų laiškai nesiunčiami. Organizatoriaus puslapio atnaujinimas pakartoja nepavykusį siuntimą. Esant neaiškiam daliniam siuntimo sutrikimui, gali ateiti dublikatas.
Vietinis testas su imituotomis „Google“ paslaugomis: node test.cjs. Galutinės suvestinės eiga patikrinta vietiniu imituotu bandymu; realus paskutinės poros sukimas su v3 dar netestuotas.

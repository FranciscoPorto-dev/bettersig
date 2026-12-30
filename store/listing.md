# Store listing

Texts for Firefox Add-ons, the Chrome Web Store and Edge Add-ons. Screenshots are in `screenshots/` and use invented data.

## Name

betterSig

## Summary (up to 132 characters)

- PT: Um SIGARRA mais limpo para estudantes da U.Porto: horário, exames, vagas nas turmas e conta corrente fáceis de ler.
- EN: A cleaner SIGARRA for U.Porto students: timetable, exams, class vacancies and account balance that are easy to read.

## Description, PT

O betterSig redesenha as páginas do SIGARRA que os estudantes da Universidade do Porto mais usam. Funciona nas 14 faculdades:
FAUP, FBAUP, FCNAUP, FCUP, FADEUP, FDUP, FEP, FEUP, FFUP, FLUP, FMDUP, FMUP, FPCEUP e ICBAS.

- Pesquisa rápida: carrega em Ctrl K (⌘K no Mac) e vai direto a uma página, cadeira, docente ou sala.
- Horário: a semana inteira, com uma cor por cadeira. Carrega numa aula para veres sala, docente e datas.
- Exames: os teus exames por data, com os dias livres entre eles e os que calham à mesma hora.
- Perfil: a média, os créditos e as notas de cada ano, tudo na mesma página.
- Turmas: uma tabela mostra que turmas ainda têm vaga em todas as cadeiras que vais fazer.
- Conta corrente: o próximo pagamento, as prestações pagas e os recibos.
- Cinco temas, cada um com versão clara e escura.

Podes desligar cada parte no menu da extensão. Nas páginas redesenhadas, a versão do SIGARRA fica sempre a um clique.

O betterSig não recolhe dados, não pede a tua palavra-passe e só funciona nas páginas das faculdades em sigarra.up.pt.

Projeto independente. Não é feito nem apoiado pela Universidade do Porto ou pelas suas faculdades.

## Description, EN

betterSig redesigns the SIGARRA pages that University of Porto students use most. It works at all 14 faculties:
FAUP, FBAUP, FCNAUP, FCUP, FADEUP, FDUP, FEP, FEUP, FFUP, FLUP, FMDUP, FMUP, FPCEUP and ICBAS.

- Quick search: press Ctrl K (⌘K on a Mac) to go straight to a page, course unit, staff member or room.
- Timetable: the whole week, with one colour per course unit. Click a class for its room, teacher and dates.
- Exams: your exams by date, with the free days between them and any at the same time.
- Profile: your average, credits and grades for each year, all on one page.
- Classes: a table shows which classes still have places in every course unit you are taking.
- Account balance: the next payment, the instalments you have paid and your receipts.
- Five themes, each with a light and a dark version.

You can switch off each part in the extension's menu. On redesigned pages, SIGARRA's own version is always one click away.

betterSig collects no data, never asks for your password and only runs on the faculty pages of sigarra.up.pt.

This is an independent project. It is not made or endorsed by the University of Porto or its faculties.

## Answers for the review forms

- Licence: MIT.
- Source code and support: https://github.com/FranciscoPorto-dev/bettersig
- Privacy policy: https://github.com/FranciscoPorto-dev/bettersig/blob/main/PRIVACY.md
- Category: Appearance (Firefox), Education (Chrome, Edge).
- Single purpose: makes SIGARRA, the information system of the University of Porto, easier for students to read and navigate.
- `storage` permission: saves the chosen theme and which features are on.
- Access to `sigarra.up.pt/<faculty>`, for the 14 faculties: the extension restyles those pages and runs nowhere else.
- Remote code: none. Data collected: none.
- Note for the reviewer: the homepage, course unit pages, class enrolment and class vacancies can be tested without an
  account. The timetable, exams, profile and account balance need a student login. All text shown comes from the page being viewed.

## Chrome Web Store form

Up to five screenshots: 1, 2, 3, 4 and 6. Small promo tile: `chrome-promo-440x280.png`. Store icon: `../public/icon/128.png`.

- Category: Education. Language: Portuguese (Portugal).
- Single purpose: Redesigns SIGARRA, the information system of the University of Porto, so students can read and navigate it more easily.
- Why `storage`: Saves the chosen theme and which features are switched on.
- Why access to `https://sigarra.up.pt/`: SIGARRA has one section for each of the 14 faculties. The extension changes the layout of these pages. It does not run on any
  other site.
- Remote code: No.
- Data usage: tick "Personally identifiable information", "Financial and payment information" and "Website content".
  Google asks for this even when data is only handled on the device. betterSig shows the student's name, number, grades
  and payments from the page they are on. It does not save them or send them anywhere.
- Tick the three statements: no sale of data, no unrelated use, no use for credit checks. All three are true.
- Test instructions: No account is needed for https://sigarra.up.pt/feup/pt/web_page.Inicial and
  https://sigarra.up.pt/feup/pt/it_geral.vagas?pv_curso_id=22841. The timetable, profile, exams and account balance need a
  student login, so a test account cannot be provided. The screenshots show them with invented data.

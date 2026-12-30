<img src="assets/icon.svg" width="64" height="64" alt="">

# betterSig

A browser extension that makes SIGARRA easier to use for University of Porto students. It works at all 14 faculties.

![Homepage with quick search, news and events](store/screenshots/5-inicio.png)

| Timetable | My exams |
| --- | --- |
| ![Week view with one colour per course](store/screenshots/1-horario.png) | ![Exams by day, with free days and a clash marked](store/screenshots/2-exames.png) |
| **Class vacancies** | **Profile** |
| ![Grid of places left in each class](store/screenshots/3-vagas.png) | ![Average, credits and grades](store/screenshots/6-perfil.png) |

![Account balance in the dark version, with the next payment first](store/screenshots/4-conta-corrente.png)

The student in these screenshots is invented.

## Features

- Quick search (`Ctrl K`, `⌘K` or `/`) jumps to any page, or looks up a course unit, staff member or room.
- One navigation bar replaces the header and the left menu.
- The menus and the homepage come from your faculty's own SIGARRA: its links, news, events and notices.
- Course unit pages show code, credits and student count at the top, draw the assessment weights as bars,
  and split the rest into sections that open and close.
- The timetable is a week view with one colour per course. Clicking a class shows its room, teacher and dates.
- The profile shows the average, credits and grades by year, which SIGARRA keeps on a separate page.
- The account balance leads with the next payment, shows which instalments are paid and keeps every receipt.
- "My exams" lists your own exams by day, with free days and clashes. A programme's exam calendar can be filtered by
  course unit.
- Class enrolment is a searchable list of programmes. Vacancies are a grid that finds the classes with places in
  every course unit you are taking.
- Five themes, each with a light and a dark version.
- Each feature has its own switch in the popup. With all of them off, SIGARRA is unchanged.
- The redesigned pages keep SIGARRA's own version one click away. If betterSig cannot read a page, it leaves it alone.

betterSig does not store passwords, collect data or contact any server of its own. See the
[privacy policy](PRIVACY.md). It is not made or endorsed by the University of Porto or its faculties.

The pages behind a login (timetable, exams, profile and account balance) have only been tested with a FEUP account. If one
looks wrong at your faculty, please [open an issue](https://github.com/FranciscoPorto-dev/bettersig/issues) without
personal data in it.

## Development

You need Node 22 and pnpm.

```sh
pnpm install
pnpm dev             # Chrome, reloads on save
pnpm dev:firefox
pnpm typecheck
pnpm test
```

## Install a local build

**Chrome, Edge and other Chromium browsers.** Run `pnpm build`, open `chrome://extensions`, turn on
developer mode, choose "Load unpacked" and select `dist/chrome-mv3`.

**Zen.** Run `pnpm zip:firefox`. In `about:config`, set `xpinstall.signatures.required` to `false`, because the
build is not signed. Then open `about:addons`, choose "Install Add-on From File" in the gear menu and select
`dist/bettersig-<version>-firefox.zip`. It stays installed after a restart.

**Firefox.** Run `pnpm build:firefox`, open `about:debugging#/runtime/this-firefox`, choose
"Load Temporary Add-on" and select `dist/firefox-mv2/manifest.json`. The browser removes it when it closes.

## Add a theme

Add one entry to `THEMES` in `lib/themes.ts`: colours for light and dark, corner radius, title width and an
optional pattern. The popup lists it by itself. `pnpm test` fails if any of its text would be hard to read.

## Layout

| Path | Contents |
| --- | --- |
| `entrypoints/sigarra.content/` | Script and stylesheet that run on SIGARRA |
| `entrypoints/popup/` | Settings popup |
| `lib/navbar.ts`, `lib/links.ts` | Navigation bar and its links |
| `lib/themes.ts`, `lib/settings.ts` | Themes and saved settings |
| `lib/palette.ts` | Quick search |
| `lib/masthead.ts`, `lib/facts.ts` | Title band and the key facts of a course unit |
| `lib/home.ts` | Homepage |
| `lib/sections.ts`, `lib/weights.ts` | Course unit sections and assessment weights |
| `lib/timetable.ts`, `lib/timetable-data.ts` | Timetable, and the reader for SIGARRA's data |
| `lib/panel.ts` | Shows a new view in place of a page's content and keeps the original |
| `lib/account.ts`, `lib/account-data.ts` | Account balance |
| `lib/profile.ts`, `lib/record.ts` | Profile, and the reader for grades |
| `lib/exams.ts` | Exam calendars |
| `lib/enrolment.ts`, `lib/vacancies.ts` | Class enrolment and vacancies |
| `lib/session.ts`, `lib/page.ts` | Reads the logged-in user, page name and school year |
| `store/` | Texts and screenshots for the extension stores |

Save SIGARRA pages you need for reference in `private/`. Git ignores that folder because the pages can hold personal data.

## Credits

Inspired by [NitSig](https://github.com/NIAEFEUP/nitsig) by NIAEFEUP. The typeface is
[Archivo](public/fonts/LICENSE.txt), under the SIL Open Font License.

## License

[MIT](LICENSE). The typeface keeps its own license.

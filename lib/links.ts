import { text, type Link } from "./dom";
import { pageFaculty } from "./faculties";
import { schoolYear, type Lang } from "./page";

export interface NavGroup {
    label: string;
    links: Link[];
}

type Row = [pt: string, en: string, path: string];

interface Group {
    pt: string;
    en: string;
    rows: Row[];
}

/** SIGARRA's own modules. They have the same address at every faculty. */
const ENROL: Row = ["Escolher turmas", "Choose classes", "it_geral.ver_insc"];
const COURSES: Row = ["Cursos", "Courses", "cur_geral.cur_inicio"];
const NEWS: Row = ["Notícias", "News", "noticias_geral.lista_noticias"];

/** FEUP's menus. The numbered pages exist only there. */
const FEUP: Group[] = [
    {
        pt: "Estudantes",
        en: "Students",
        rows: [
            ENROL,
            ["Exames", "Exams", "web_base.gera_pagina?p_pagina=242382"],
            ["Matrículas e inscrições", "Enrolment", "web_base.gera_pagina?p_pagina=241991"],
            ["Propinas", "Tuition fees", "web_base.gera_pagina?p_pagina=propinas%20ano%20corrente"],
            ["Bolsas e incentivos", "Grants", "web_base.gera_pagina?p_pagina=242366"],
            ["Estatutos especiais", "Special statuses", "web_base.gera_pagina?p_pagina=242322"],
            ["Tudo para estudantes", "Everything for students", "web_base.gera_pagina?p_pagina=ESTUDANTES"],
        ],
    },
    {
        pt: "Faculdade",
        en: "Faculty",
        rows: [
            COURSES,
            ["Departamentos", "Departments", "uni_geral.nivel_list?pv_nivel_id=1"],
            ["Serviços", "Services", "uni_geral.nivel_list?pv_nivel_id=4"],
            ["Calendário escolar", "School calendar", "web_base.gera_pagina?p_pagina=2392"],
            NEWS,
        ],
    },
];

const SEARCH: Group = {
    pt: "Pesquisar",
    en: "Search",
    rows: [
        ["Unidades curriculares", "Course units", "ucurr_geral.pesquisa_ucs"],
        ["Turmas", "Classes", "it_turmas_geral.formquery"],
        ["Horários", "Timetables", "hor_geral.pesquisa_form"],
        ["Estudantes", "Students", "fest_geral.fest_query"],
        ["Pessoal", "Staff", "func_geral.formquery"],
        ["Salas", "Rooms", "instal_geral.espaco_query"],
        ["Edifícios", "Buildings", "instal_geral.edificio_query"],
        ["Publicações", "Publications", "pub_geral.pub_pesquisa"],
        ["Todas as pesquisas", "All searches", "web_base.gera_pagina?p_pagina=1831"],
    ],
};

const STUDY = /matr[ií]cula|enrolment|calend[áa]rio|calendar|ano letivo|school year|exames|exams|hor[áa]rios$|timetable/i;
const STUDENTS = /estudantes?$|students?$|students? portal|acad[ée]mico$/i;
const SEARCH_PAGE = /^(pesquisa( orientada)?|(guided )?search)$/i;

export const base = (lang: Lang) => `/${pageFaculty(location.href)}/${lang}/`;

const toLink =
    (lang: Lang) =>
    ([pt, en, path]: Row): Link => ({ label: lang === "en" ? en : pt, path: base(lang) + path });

export function navGroups(lang: Lang): NavGroup[] {
    const toGroup = (g: Group): NavGroup => ({ label: g[lang], links: g.rows.map(toLink(lang)) });
    if (pageFaculty(location.href) === "feup") return [...FEUP, SEARCH].map(toGroup);

    const search = toGroup(SEARCH);
    const fixed = [toLink(lang)(ENROL), ...search.links].map((link) => address(link.path));
    const own = readLinks("#menu-navegacao-conteudo a[href]").filter((link) => !fixed.includes(address(link.path)));
    const students = own.filter((link) => STUDENTS.test(link.label) || STUDY.test(link.label));
    const rest = own.filter((link) => !students.includes(link));
    const institute = pageFaculty(location.href) === "icbas";
    return [
        { label: lang === "en" ? "Students" : "Estudantes", links: [toLink(lang)(ENROL), ...students] },
        {
            label: lang === "en" ? (institute ? "Institute" : "Faculty") : institute ? "Instituto" : "Faculdade",
            links: rest.length ? rest : [COURSES, NEWS].map(toLink(lang)),
        },
        search,
    ];
}


/** SIGARRA writes the same page name in upper or lower case. */
export const address = (path: string) => new URL(path, location.href).href.toLowerCase();

/** Reads links from SIGARRA's page. It uses links without an address as headings and spacers. */
function readLinks(selector: string): Link[] {
    const links = new Map<string, Link>();
    for (const a of document.querySelectorAll<HTMLAnchorElement>(selector)) {
        const label = text(a);
        if (!label || !a.getAttribute("href")!.trim() || SEARCH_PAGE.test(label)) continue;
        if (!links.has(address(a.href))) links.set(address(a.href), { label, path: a.href });
    }
    return [...links.values()];
}

/** The first things a visitor may want. Faculties keep calendars and exam dates in the side column of the homepage. */
export function homeShortcuts(lang: Lang): Link[] {
    const students = navGroups(lang)[0]!.links;
    if (pageFaculty(location.href) === "feup") return students.slice(0, 5);
    const aside = readLinks("#colunaextra .caixa-opcoes a[href]").filter((link) => STUDY.test(link.label));
    const seen = students.map((link) => address(link.path));
    const links = [...students, ...aside.filter((link) => !seen.includes(address(link.path)))].slice(0, 4);
    return [...links, toLink(lang)(COURSES)];
}

export function accountLinks(lang: Lang, student: string | null, today: Date): Link[] {
    const own: Row[] = student
        ? [
              ["Perfil", "Profile", `fest_geral.cursos_list?pv_num_unico=${student}`],
              [
                  "Horário",
                  "Timetable",
                  `hor_geral.estudantes_view?pv_num_unico=${student}&pv_ano_lectivo=${schoolYear(today)}&pv_periodos=1`,
              ],
              ["Os meus exames", "My exams", `exa_geral.mapa_de_exames?pv_estud_num=${student}`],
              ["Conta corrente", "Account balance", `gpag_ccorrente_geral.conta_corrente_view?pct_cod=${student}`],
          ]
        : [];
    const logout: Row = ["Terminar sessão", "Log out", "vld_validacao.sair?p_address=WEB_PAGE.INICIAL"];
    return [...own, logout].map(toLink(lang));
}

/** SIGARRA reads addresses as ISO-8859-1, so "matemática" must be sent as `matem%E1tica`. */
export function encodeLatin1(value: string): string {
    return [...value]
        .map((char) => {
            const code = char.codePointAt(0)!;
            if (code < 0x80) return encodeURIComponent(char);
            return code <= 0xff ? `%${code.toString(16).toUpperCase()}` : "";
        })
        .join("");
}

/** Searches that SIGARRA can run from an address alone. */
export function searchLinks(lang: Lang, query: string, today: Date): Link[] {
    const q = encodeLatin1(query);
    const unit = /^[a-z.]*\d{2,}$/i.test(query) ? "pv_uc_codigo" : "pv_uc_nome";
    const rows: Row[] = [
        [
            "Unidades curriculares",
            "Course units",
            `ucurr_geral.pesquisa_ocorr_ucs_list?pv_ano_lectivo=${schoolYear(today)}&${unit}=${q}`,
        ],
        ["Pessoal", "Staff", `func_geral.QueryList?p_nome=${q}`],
        ["Salas", "Rooms", `instal_geral.espaco_list?pv_sigla=${q}`],
    ];
    return rows.map(toLink(lang));
}

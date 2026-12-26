import type { Link } from "./dom";
import { schoolYear, type Lang } from "./page";

export interface NavGroup {
    label: string;
    links: Link[];
}

type Row = [pt: string, en: string, path: string];

const GROUPS: { pt: string; en: string; rows: Row[] }[] = [
    {
        pt: "Estudantes",
        en: "Students",
        rows: [
            ["Escolher turmas", "Choose classes", "it_geral.ver_insc"],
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
            ["Cursos", "Courses", "cur_geral.cur_inicio"],
            ["Departamentos", "Departments", "uni_geral.nivel_list?pv_nivel_id=1"],
            ["Serviços", "Services", "uni_geral.nivel_list?pv_nivel_id=4"],
            ["Calendário escolar", "School calendar", "web_base.gera_pagina?p_pagina=2392"],
            ["Notícias", "News", "noticias_geral.lista_noticias"],
        ],
    },
    {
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
    },
];

export const base = (lang: Lang) => `/feup/${lang}/`;

const toLink =
    (lang: Lang) =>
    ([pt, en, path]: Row): Link => ({ label: lang === "en" ? en : pt, path: base(lang) + path });

export function navGroups(lang: Lang): NavGroup[] {
    return GROUPS.map((g) => ({ label: g[lang], links: g.rows.map(toLink(lang)) }));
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

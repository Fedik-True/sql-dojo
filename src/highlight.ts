// Just enough SQL highlighting for an exercise editor: keywords, functions, strings, numbers, comments.

const KEYWORDS = new Set(
  `select from where and or not in is null as join left right inner outer full cross on group by order having
   limit offset distinct case when then else end with union all exists between like asc desc insert into values
   update set delete create table drop alter primary key references default over partition rows range preceding
   following current row filter except intersect natural using glob escape collate recursive`
    .split(/\s+/)
    .filter(Boolean),
);
const FUNCTIONS = new Set(
  `count sum avg min max round abs coalesce ifnull nullif length lower upper substr trim replace instr date time
   datetime julianday strftime printf cast total group_concat rank dense_rank row_number lag lead first_value
   last_value ntile percent_rank cume_dist iif`
    .split(/\s+/)
    .filter(Boolean),
);

const TOKEN = /(--[^\n]*)|('(?:[^']|'')*'?)|("(?:[^"]|"")*"?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_][A-Za-z_0-9]*)|([\s\S])/g;

export function highlight(sql: string, into: HTMLElement): void {
  into.replaceChildren();
  let plain = "";
  const flush = () => {
    if (plain) into.append(plain);
    plain = "";
  };
  const span = (cls: string, text: string) => {
    flush();
    const s = document.createElement("span");
    s.className = cls;
    s.textContent = text;
    into.append(s);
  };
  for (const m of sql.matchAll(TOKEN)) {
    const [text, comment, string, quoted, number, word] = m;
    if (comment) span("tok-comment", text);
    else if (string) span("tok-string", text);
    else if (quoted) span("tok-ident", text);
    else if (number) span("tok-number", text);
    else if (word && KEYWORDS.has(word.toLowerCase())) span("tok-keyword", text);
    else if (word && FUNCTIONS.has(word.toLowerCase()) && sql[m.index + text.length] === "(") span("tok-function", text);
    else plain += text;
  }
  flush();
  // a trailing newline needs something after it, or the overlay ends one line short of the textarea
  into.append("\n");
}

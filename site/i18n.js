// 网站自己的文字（不含帖子和标语）：用中文原文当钥匙，查其他语言
(() => {
  const LOCALE = { zh: "zh-CN", en: "en-US", ja: "ja-JP", ko: "ko-KR", es: "es-ES", fr: "fr-FR", de: "de-DE", ru: "ru-RU" }, LANGS = Object.keys(LOCALE);
  // 每行依次是：中文、英语、日语、韩语、西班牙语、法语、德语、俄语。{x} 是要填进去的内容
  const WORDS = {};
  for (const [zh, en, ja, ko, es, fr, de, ru] of [
    ["菜单", "Menu", "メニュー", "메뉴", "Menú", "Menu", "Menü", "Меню"],
    ["搜索", "Search", "検索", "검색", "Buscar", "Rechercher", "Suchen", "Поиск"],
    ["搜索帖子", "Search posts", "投稿を検索", "게시물 검색", "Buscar posts", "Rechercher des posts", "Beiträge suchen", "Поиск постов"],
    ["内容、用户名或链接", "Text, name or link", "本文・名前・リンク", "내용, 이름 또는 링크", "Texto, nombre o enlace", "Texte, nom ou lien", "Text, Name oder Link", "Текст, имя или ссылка"],
    ["清空搜索", "Clear search", "検索をクリア", "검색 지우기", "Borrar búsqueda", "Effacer la recherche", "Suche leeren", "Очистить поиск"],
    ["找到 {x} 条", "{x} found", "{x}件", "{x}건", "Resultados: {x}", "Résultats : {x}", "Treffer: {x}", "Найдено: {x}"],
    ["没有找到", "No results", "見つかりません", "결과 없음", "Sin resultados", "Aucun résultat", "Keine Treffer", "Не найдено"],
    ["收录帖子", "Posts", "投稿", "게시물", "Posts", "Posts", "Beiträge", "Посты"],
    ["涉及账号", "Accounts", "アカウント", "계정", "Cuentas", "Comptes", "Konten", "Аккаунты"],
    ["最近收录", "Last added", "最終追加", "최근 추가", "Última adición", "Dernier ajout", "Zuletzt ergänzt", "Обновлено"],
    ["统计", "Statistics", "統計", "통계", "Estadísticas", "Statistiques", "Statistik", "Статистика"],
    ["帖子", "Posts", "投稿", "게시물", "Posts", "Posts", "Beiträge", "Посты"],
    ["账号", "Accounts", "アカウント", "계정", "Cuentas", "Comptes", "Konten", "Аккаунты"],
    ["总浏览量", "Total views", "総閲覧数", "총 조회수", "Vistas totales", "Vues totales", "Aufrufe gesamt", "Всего просмотров"],
    ["帖子里提到的词", "Words mentioned in the posts", "投稿に出てくる言葉", "게시물에 나오는 말", "Palabras mencionadas en los posts", "Mots cités dans les posts", "In den Beiträgen erwähnte Wörter", "Слова, упомянутые в постах"],
    ["点图可以筛选帖子", "Click a chart to filter posts", "図をクリックすると投稿を絞り込めます", "차트를 눌러 게시물을 걸러 보세요", "Haga clic en un gráfico para filtrar", "Cliquez sur un graphique pour filtrer", "Zum Filtern ein Diagramm anklicken", "Нажмите на график, чтобы отфильтровать"],
    ["可以多选，找同时提到的帖子。", "Select several to find posts that mention them all.", "複数選ぶと、すべてを含む投稿を探せます。", "여러 개를 고르면 모두 나오는 게시물을 찾습니다.", "Elija varias para ver los posts que las mencionan todas.", "Sélectionnez-en plusieurs pour trouver les posts qui les citent tous.", "Mehrere auswählen, um Beiträge mit allen Wörtern zu finden.", "Выберите несколько, чтобы найти посты со всеми сразу."],
    ["每条帖子的点赞量", "Likes per post", "投稿ごとのいいね数", "게시물별 좋아요 수", "Me gusta por post", "J’aime par post", "Likes pro Beitrag", "Отметки «Нравится» у каждого поста"],
    ["一个点是一条帖子，越靠右点赞越多。点一下看帖子。", "Each dot is a post; farther right means more likes. Click a dot to see the post.", "点の一つ一つが投稿です。右にあるほどいいねが多く、クリックすると投稿を見られます。", "점 하나가 게시물 하나이며, 오른쪽일수록 좋아요가 많습니다. 누르면 게시물을 볼 수 있습니다.", "Cada punto es un post; cuanto más a la derecha, más me gusta. Haga clic en un punto para ver el post.", "Chaque point est un post ; plus il est à droite, plus il a de j’aime. Cliquez sur un point pour voir le post.", "Jeder Punkt ist ein Beitrag; je weiter rechts, desto mehr Likes. Punkt anklicken, um den Beitrag zu sehen.", "Каждая точка — пост; чем правее, тем больше отметок «Нравится». Нажмите на точку, чтобы увидеть пост."],
    ["没有点赞数据：{x} 条", "Posts without like data: {x}", "いいね数のデータなし：{x}件", "좋아요 데이터 없음: {x}건", "Posts sin datos de me gusta: {x}", "Posts sans données de j’aime : {x}", "Beiträge ohne Like-Zahlen: {x}", "Постов без данных об отметках «Нравится»: {x}"],
    ["{x} 次点赞", "Likes: {x}", "いいね：{x}", "좋아요: {x}", "Me gusta: {x}", "J’aime : {x}", "Likes: {x}", "Нравится: {x}"],
    ["每个账号收录的帖子数", "Archived posts per account", "アカウント別の保存投稿数", "계정별 수록 게시물 수", "Posts archivados por cuenta", "Posts archivés par compte", "Archivierte Beiträge pro Konto", "Число постов в архиве по аккаунтам"],
    ["这是本站收录的帖子的分布，不代表日本社会的比例。点赞量和浏览量是收录时的数字。", "These charts describe the posts archived here, not Japanese society as a whole. Like and view counts were recorded when each post was archived.", "これは当サイトが保存した投稿の分布であり、日本社会全体の割合を示すものではありません。いいね数と閲覧数は保存時のものです。", "이 통계는 이 사이트에 수록된 게시물의 분포이며, 일본 사회 전체의 비율을 뜻하지 않습니다. 좋아요 수와 조회수는 수록 당시의 숫자입니다.", "Estos gráficos describen los posts archivados aquí, no a la sociedad japonesa en su conjunto. Los me gusta y las vistas son los del momento en que se archivó cada post.", "Ces graphiques décrivent les posts archivés ici, pas la société japonaise dans son ensemble. Les j’aime et les vues sont ceux relevés lors de l’archivage.", "Die Diagramme beschreiben die hier archivierten Beiträge, nicht die japanische Gesellschaft insgesamt. Like- und Aufrufzahlen stammen vom Zeitpunkt der Archivierung.", "Графики описывают посты из этого архива, а не японское общество в целом. Отметки «Нравится» и просмотры указаны на момент добавления в архив."],
    ["每条帖子的浏览量", "Views per post", "投稿ごとの閲覧数", "게시물별 조회수", "Vistas por post", "Vues par post", "Aufrufe pro Beitrag", "Просмотры каждого поста"],
    ["一个点是一条帖子，越靠右看的人越多。点一下看帖子。", "Each dot is a post; farther right means more views. Click a dot to see the post.", "点の一つ一つが投稿です。右にあるほど閲覧数が多く、クリックすると投稿を見られます。", "점 하나가 게시물 하나이며, 오른쪽일수록 조회수가 많습니다. 누르면 게시물을 볼 수 있습니다.", "Cada punto es un post; cuanto más a la derecha, más vistas. Haga clic en un punto para ver el post.", "Chaque point est un post ; plus il est à droite, plus il a été vu. Cliquez sur un point pour voir le post.", "Jeder Punkt ist ein Beitrag; je weiter rechts, desto mehr Aufrufe. Punkt anklicken, um den Beitrag zu sehen.", "Каждая точка — пост; чем правее, тем больше просмотров. Нажмите на точку, чтобы увидеть пост."],
    ["没有浏览量数据：{x} 条", "Posts without view data: {x}", "閲覧数のデータなし：{x}件", "조회수 데이터 없음: {x}건", "Posts sin datos de vistas: {x}", "Posts sans données de vues : {x}", "Beiträge ohne Aufrufzahlen: {x}", "Постов без данных о просмотрах: {x}"],
    ["{x} 次浏览", "Views: {x}", "閲覧数：{x}", "조회수: {x}", "Vistas: {x}", "Vues : {x}", "Aufrufe: {x}", "Просмотры: {x}"],
    ["{x} 条帖子", "Posts: {x}", "投稿：{x}件", "게시물: {x}건", "Posts: {x}", "Posts : {x}", "Beiträge: {x}", "Посты: {x}"],
    ["发帖日期（日本时间）", "Date posted (Japan time)", "投稿日（日本時間）", "게시 날짜(일본 시간)", "Fecha de publicación (hora de Japón)", "Date de publication (heure du Japon)", "Veröffentlicht am (japanische Zeit)", "Дата публикации (японское время)"],
    ["发帖时段（日本时间）", "Hour posted (Japan time)", "投稿時間帯（日本時間）", "게시 시간대(일본 시간)", "Hora de publicación (hora de Japón)", "Heure de publication (heure du Japon)", "Uhrzeit (japanische Zeit)", "Время публикации (японское время)"],
    ["更早", "Earlier", "それ以前", "그 이전", "Antes", "Avant", "Früher", "Раньше"],
    ["显示更多", "Show more", "もっと見る", "더 보기", "Mostrar más", "Afficher plus", "Mehr anzeigen", "Показать ещё"],
    ["去掉条件：{x}", "Remove filter: {x}", "条件を外す：{x}", "조건 제거: {x}", "Quitar filtro: {x}", "Retirer le filtre : {x}", "Filter entfernen: {x}", "Убрать фильтр: {x}"],
    ["全部清除", "Clear all", "すべてクリア", "모두 지우기", "Borrar todo", "Tout effacer", "Alle löschen", "Сбросить всё"],
    ["南京", "Nanjing", "南京", "난징", "Nankín", "Nankin", "Nanking", "Нанкин"],
    ["屠杀", "massacre", "虐殺", "학살", "masacre", "massacre", "Massaker", "резня"],
    ["历史", "history", "歴史", "역사", "historia", "histoire", "Geschichte", "история"],
    ["侵略", "invasion, aggression", "侵略", "침략", "invasión, agresión", "invasion, agression", "Invasion, Angriff", "вторжение, агрессия"],
    ["捏造", "fabrication", "捏造", "날조", "invención", "invention", "Erfindung", "выдумка"],
    ["谎言", "lie", "嘘", "거짓말", "mentira", "mensonge", "Lüge", "ложь"],
    ["证据", "evidence", "証拠", "증거", "pruebas", "preuves", "Beweise", "доказательства"],
    ["慰安妇", "“comfort women”", "慰安婦", "‘위안부’", "«mujeres de consuelo»", "« femmes de réconfort »", "„Trostfrauen“", "«женщины для утешения»"],
    ["共产党", "Communist Party", "共産党", "공산당", "Partido Comunista", "Parti communiste", "Kommunistische Partei", "Компартия"],
    ["国民党", "Kuomintang", "国民党", "국민당", "Kuomintang", "Kuomintang", "Kuomintang", "Гоминьдан"],
    ["受害", "harm, victimhood", "被害", "피해", "daño, víctimas", "préjudice, victimes", "Schaden, Opfer", "ущерб, жертвы"],
    ["30 万（遇难人数）", "300,000 (death toll)", "30万（犠牲者数）", "30만(희생자 수)", "300 000 (víctimas)", "300 000 (victimes)", "300.000 (Todesopfer)", "300 000 (число жертв)"],
    ["平民", "civilians", "民間人", "민간인", "civiles", "civils", "Zivilisten", "мирные жители"],
    ["照片", "photos", "写真", "사진", "fotos", "photos", "Fotos", "фотографии"],
    ["支那（对中国的蔑称）", "Shina (slur for China)", "支那（中国の蔑称）", "지나(중국 멸칭)", "Shina (término despectivo para China)", "Shina (terme péjoratif pour la Chine)", "Shina (abwertend für China)", "Сина (уничижительно о Китае)"],
    ["犯罪", "crime", "犯罪", "범죄", "crimen", "crime", "Verbrechen", "преступление"],
    ["靖国神社", "Yasukuni Shrine", "靖国神社", "야스쿠니 신사", "santuario Yasukuni", "sanctuaire Yasukuni", "Yasukuni-Schrein", "храм Ясукуни"],
    ["便衣兵", "soldiers in plain clothes", "便衣兵", "편의병(사복 군인)", "soldados de paisano", "soldats en civil", "Soldaten in Zivil", "солдаты в штатском"],
    ["感谢", "gratitude", "感謝", "감사", "gratitud", "gratitude", "Dankbarkeit", "благодарность"],
    ["原子弹爆炸", "atomic bombings", "原爆", "원자폭탄", "bombas atómicas", "bombes atomiques", "Atombomben", "атомные бомбардировки"],
    ["强征", "forced recruitment", "強制連行", "강제 연행", "reclutamiento forzoso", "recrutement forcé", "Zwangsrekrutierung", "насильственный увоз"],
    ["殖民地", "colony", "植民地", "식민지", "colonia", "colonie", "Kolonie", "колония"],
    ["战犯", "war criminals", "戦犯", "전범", "criminales de guerra", "criminels de guerre", "Kriegsverbrecher", "военные преступники"],
    ["东京审判", "Tokyo Trials", "東京裁判", "도쿄 재판", "Juicios de Tokio", "procès de Tokyo", "Tokioter Prozesse", "Токийский процесс"],
    ["通州事件", "Tongzhou incident", "通州事件", "퉁저우 사건", "incidente de Tongzhou", "incident de Tongzhou", "Tongzhou-Zwischenfall", "инцидент в Тунчжоу"],
    ["建国", "founding of the state", "建国", "건국", "fundación del Estado", "fondation de l’État", "Staatsgründung", "основание государства"],
    ["反日", "anti-Japanese", "反日", "반일", "antijaponés", "antijaponais", "antijapanisch", "антияпонский"],
    ["宣传", "propaganda", "プロパガンダ", "프로파간다", "propaganda", "propagande", "Propaganda", "пропаганда"],
    ["731 部队", "Unit 731", "731部隊", "731부대", "Unidad 731", "Unité 731", "Einheit 731", "отряд 731"],
    ["天安门", "Tiananmen", "天安門", "톈안먼", "Tiananmen", "Tian’anmen", "Tian’anmen", "Тяньаньмэнь"],
    ["道歉", "apology", "謝罪", "사죄", "disculpa", "excuses", "Entschuldigung", "извинения"],
    ["百人斩", "“100-man killing contest”", "百人斬り", "‘100인 참수 경쟁’", "«concurso de matar a 100»", "« concours des 100 têtes »", "„Wettstreit der 100 Köpfe“", "«состязание: убить 100 человек»"],
    ["大东亚", "“Greater East Asia”", "大東亜", "‘대동아’", "«Gran Asia Oriental»", "« Grande Asie orientale »", "„Großostasien“", "«Великая Восточная Азия»"],
    ["语言", "Language", "言語", "언어", "Idioma", "Langue", "Sprache", "Язык"],
    ["说明", "About", "このサイトについて", "소개", "Acerca de", "À propos", "Über diese Seite", "О сайте"],
    ["关闭", "Close", "閉じる", "닫기", "Cerrar", "Fermer", "Schließen", "Закрыть"],
    ["这里存档的，是部分日本用户在 X.COM 平台上否认、淡化或美化日本侵略历史的帖子，例如否认南京大屠杀，或把侵略说成“解放亚洲”。", "An archive of posts on X.com by some Japanese users who deny, downplay or glorify Japan’s history of aggression, for example by denying the Nanjing Massacre or calling the invasions the “liberation of Asia”.", "日本の侵略の歴史を否定・矮小化・美化する、一部の日本人ユーザーのX.comへの投稿を保存しています。南京大虐殺の否定や、侵略を「アジア解放」と呼ぶものなどです。", "일본의 침략 역사를 부정하거나 축소하거나 미화하는 일부 일본인 사용자의 X.com 게시물을 보존한 곳입니다. 난징대학살을 부정하거나 침략을 ‘아시아 해방’이라고 부르는 글 등이 있습니다.", "Archivo de posts publicados en X.com por algunos usuarios japoneses que niegan, minimizan o glorifican la historia de agresión de Japón; por ejemplo, al negar la masacre de Nankín o llamar a las invasiones «liberación de Asia».", "Archive de posts publiés sur X.com par certains utilisateurs japonais qui nient, minimisent ou glorifient l’histoire des agressions japonaises, par exemple en niant le massacre de Nankin ou en qualifiant les invasions de « libération de l’Asie ».", "Ein Archiv von Beiträgen auf X.com, in denen einige japanische Nutzer Japans Angriffskriege leugnen, verharmlosen oder verherrlichen, etwa indem sie das Massaker von Nanking leugnen oder die Invasionen als „Befreiung Asiens“ bezeichnen.", "Архив постов на X.com, в которых некоторые японские пользователи отрицают, преуменьшают или прославляют японскую агрессию: например, отрицают Нанкинскую резню или называют вторжения «освобождением Азии»."],
    ["本站只记录，收录不代表认同，也请勿骚扰发帖的人。", "This site only keeps a record. Inclusion is not endorsement. Please do not harass the authors.", "当サイトは記録のみを目的としています。掲載は賛同を意味しません。投稿者への嫌がらせはおやめください。", "이 사이트는 기록만 합니다. 수록은 동의를 뜻하지 않습니다. 작성자를 괴롭히지 마세요.", "Este sitio solo deja constancia. Incluir un post no significa respaldarlo. No acose a sus autores.", "Ce site ne fait que documenter. La présence d’un post ici ne vaut pas approbation. Merci de ne pas harceler les auteurs.", "Diese Seite dokumentiert nur. Die Aufnahme bedeutet keine Zustimmung. Bitte belästigen Sie die Verfasser nicht.", "Этот сайт только фиксирует. Публикация здесь не означает согласия. Пожалуйста, не преследуйте авторов."],
    ["拖动", "Drag", "ドラッグ", "드래그", "Arrastrar", "Glisser", "Ziehen", "Перетаскивание"],
    ["转动空间", "Turn the space", "空間を回す", "공간 회전", "Girar el espacio", "Faire tourner l’espace", "Raum drehen", "Повернуть пространство"],
    ["单击", "Click", "クリック", "클릭", "Clic", "Clic", "Klick", "Щелчок"],
    ["帖子飞到眼前", "Bring a post closer", "投稿を手前に表示", "게시물을 앞으로 가져오기", "Acercar un post", "Rapprocher un post", "Beitrag heranholen", "Приблизить пост"],
    ["双击", "Double-click", "ダブルクリック", "더블 클릭", "Doble clic", "Double-clic", "Doppelklick", "Двойной щелчок"],
    ["打开 X 原帖（原帖删除后失效）", "Open the original on X (unless deleted)", "Xで元の投稿を開く（削除済みは不可）", "X에서 원본 열기 (삭제된 글 제외)", "Abrir el original en X (si no se ha borrado)", "Ouvrir l’original sur X (sauf s’il est supprimé)", "Original auf X öffnen (falls nicht gelöscht)", "Открыть оригинал в X (если не удалён)"],
    ["翻译", "Translate", "翻訳", "번역", "Traducir", "Traduire", "Übersetzen", "Перевод"],
    ["帖子请用浏览器自带翻译或网页翻译工具", "For posts, use your browser’s translator or a web page translation tool", "投稿はブラウザの翻訳機能やウェブ翻訳ツールをご利用ください", "게시물은 브라우저 번역 기능이나 웹 번역 도구를 이용하세요", "Para los posts, use el traductor del navegador o una herramienta de traducción web", "Pour les posts, utilisez le traducteur du navigateur ou un outil de traduction web", "Für Beiträge die Browser-Übersetzung oder ein Web-Übersetzungstool nutzen", "Для постов используйте переводчик браузера или инструмент для перевода страниц"],
    ["这里只切换网站文字，帖子保持原文", "This changes the site’s text only. Posts stay in their original language", "切り替わるのはサイトの表示だけです。投稿は原文のままです", "사이트 문구만 바뀝니다. 게시물은 원문 그대로 표시됩니다", "Solo cambia el texto del sitio. Los posts siguen en su idioma original", "Seul le texte du site change. Les posts restent dans leur langue d’origine", "Nur die Texte der Website ändern sich. Beiträge bleiben in der Originalsprache", "Меняется только текст сайта. Посты остаются на языке оригинала"],

    ["添加帖子", "Add a post", "投稿を追加", "게시물 추가", "Añadir un post", "Ajouter un post", "Beitrag hinzufügen", "Добавить пост"],
    ["申请移除", "Request removal", "削除を依頼", "삭제 요청", "Solicitar retirada", "Demander un retrait", "Entfernung beantragen", "Запросить удаление"],
    ["粘贴 X 帖子链接", "Paste an X post link", "Xの投稿リンクを貼り付け", "X 게시물 링크 붙여넣기", "Pegue un enlace de X", "Collez un lien de post X", "X-Link einfügen", "Вставьте ссылку на пост в X"],
    ["移除理由", "Reason for removal", "削除を希望する理由", "삭제 사유", "Motivo de la retirada", "Motif du retrait", "Grund für die Entfernung", "Причина удаления"],
    ["提交", "Submit", "送信", "제출", "Enviar", "Envoyer", "Senden", "Отправить"],
    ["请稍候…", "One moment…", "お待ちください…", "잠시만 기다려 주세요…", "Un momento…", "Un instant…", "Einen Moment…", "Подождите…"],
    ["已收到申请，站长会处理。", "Request received. The site owner will review it.", "依頼を受け付けました。管理者が確認します。", "요청을 접수했습니다. 관리자가 검토합니다.", "Solicitud recibida. El responsable del sitio la revisará.", "Demande reçue. Le responsable du site l’examinera.", "Anfrage erhalten. Der Betreiber der Seite wird sie prüfen.", "Запрос получен. Владелец сайта его рассмотрит."],

    ["在电脑版 Chrome 安装插件，就能在 X 上一键收录。审核通过后会显示在这里。", "Install the extension in Chrome on a computer to add posts from X with one click. They appear here once approved.", "パソコン版Chromeに拡張機能を入れると、Xの画面からワンクリックで追加できます。承認後にここに表示されます。", "PC용 Chrome에 확장 프로그램을 설치하면 X에서 클릭 한 번으로 추가할 수 있습니다. 승인되면 여기에 표시됩니다.", "Instale la extensión en Chrome para ordenador y añada posts desde X con un clic. Aparecerán aquí cuando se aprueben.", "Installez l’extension dans Chrome sur ordinateur pour ajouter des posts depuis X en un clic. Ils apparaîtront ici après validation.", "Mit der Erweiterung für Chrome am Computer fügen Sie Beiträge direkt auf X mit einem Klick hinzu. Nach der Freigabe erscheinen sie hier.", "Установите расширение в Chrome на компьютере, чтобы добавлять посты из X одним нажатием. После проверки они появятся здесь."],
    ["在 Chrome 应用商店点“添加至 Chrome”", "Click “Add to Chrome” in the Chrome Web Store", "Chromeウェブストアで「Chromeに追加」を押す", "Chrome 웹 스토어에서 ‘Chrome에 추가’ 누르기", "Pulse «Añadir a Chrome» en Chrome Web Store", "Cliquez sur « Ajouter à Chrome » dans le Chrome Web Store", "Im Chrome Web Store auf „Hinzufügen“ klicken", "Нажмите «Установить» в Интернет-магазине Chrome"],
    ["刷新 X，点帖子下方的“收录”", "Reload X, then click “收录” below a post", "Xを再読み込みし、投稿の下の「收录」を押す", "X를 새로 고치고 게시물 아래의 ‘收录’ 누르기", "Recargue X y pulse «收录» debajo de un post", "Rechargez X, puis cliquez sur « 收录 » sous un post", "X neu laden und unter einem Beitrag auf „收录“ klicken", "Обновите X и нажмите «收录» под постом"],
    ["安装插件", "Install", "インストール", "설치", "Instalar", "Installer", "Installieren", "Установить"],

    // 帖子卡片上的固定文字
    ["显示翻译", "Show translation", "翻訳を表示", "번역 보기", "Mostrar traducción", "Afficher la traduction", "Übersetzung anzeigen", "Показать перевод"],
    ["查看", "Views", "件の表示", "조회수", "Visualizaciones", "Vues", "Aufrufe", "Просмотры"],
    ["回复", "Replies", "返信", "답글", "Respuestas", "Réponses", "Antworten", "Ответы"],
    ["转发", "Reposts", "リポスト", "재게시", "Reposts", "Reposts", "Reposts", "Репосты"],
    ["点赞", "Likes", "いいね", "마음", "Me gusta", "J’aime", "„Gefällt mir“-Angaben", "Отметки «Нравится»"],
    ["收藏", "Bookmarks", "ブックマーク", "북마크", "Guardados", "Signets", "Lesezeichen", "Закладки"],
    ["数据记录于 {x}", "Figures recorded {x}", "数値の記録日：{x}", "수치 기록일: {x}", "Cifras registradas el {x}", "Chiffres relevés le {x}", "Zahlen erfasst am {x}", "Данные записаны {x}"],

    // 服务器返回的提示，要和 server/ 里的原文一字不差
    ["连不上服务器，请稍后再试", "Can't reach the server. Please try again later.", "サーバーに接続できません。後でもう一度お試しください。", "서버에 연결할 수 없습니다. 나중에 다시 시도해 주세요.", "No se puede conectar con el servidor. Inténtelo más tarde.", "Serveur injoignable. Réessayez plus tard.", "Server nicht erreichbar. Bitte später erneut versuchen.", "Нет связи с сервером. Повторите попытку позже."],
    ["服务器出错了，请稍后再试", "Server error. Please try again later.", "サーバーエラーです。後でもう一度お試しください。", "서버 오류입니다. 나중에 다시 시도해 주세요.", "Error del servidor. Inténtelo más tarde.", "Erreur du serveur. Réessayez plus tard.", "Serverfehler. Bitte später erneut versuchen.", "Ошибка сервера. Повторите попытку позже."],
    ["提交太频繁了，请过几分钟再试", "Too many requests. Please try again in a few minutes.", "送信が多すぎます。数分後にお試しください。", "요청이 너무 많습니다. 몇 분 후 다시 시도해 주세요.", "Demasiadas solicitudes. Inténtelo dentro de unos minutos.", "Trop de demandes. Réessayez dans quelques minutes.", "Zu viele Anfragen. Bitte in ein paar Minuten erneut versuchen.", "Слишком много запросов. Повторите через несколько минут."],
    ["请写明移除理由", "Please give a reason.", "理由を入力してください。", "사유를 입력해 주세요.", "Indique el motivo.", "Indiquez un motif.", "Bitte einen Grund angeben.", "Укажите причину."],
    ["网站上没有这条帖子", "This post is not on the site.", "この投稿は掲載されていません。", "수록되지 않은 게시물입니다.", "Este post no está en el sitio.", "Ce post n’est pas sur le site.", "Dieser Beitrag ist nicht auf der Seite.", "Этого поста нет на сайте."],
    ["这不是有效的链接", "That is not a valid link.", "有効なリンクではありません。", "올바른 링크가 아닙니다.", "El enlace no es válido.", "Ce lien n’est pas valide.", "Das ist kein gültiger Link.", "Недействительная ссылка."],
    ["请粘贴 X 的帖子链接，例如 https://x.com/用户名/status/数字", "Please paste an X post link, like https://x.com/name/status/123", "Xの投稿リンクを貼り付けてください。例：https://x.com/name/status/123", "X 게시물 링크를 붙여넣어 주세요. 예: https://x.com/name/status/123", "Pegue un enlace a un post de X, por ejemplo https://x.com/name/status/123", "Collez un lien de post X, par exemple https://x.com/name/status/123", "Bitte einen Link zu einem X-Beitrag einfügen, z. B. https://x.com/name/status/123", "Вставьте ссылку на пост в X, например https://x.com/name/status/123"],
    ["格式不对", "Invalid request.", "形式が正しくありません。", "형식이 올바르지 않습니다.", "Solicitud no válida.", "Demande non valide.", "Ungültige Anfrage.", "Неверный запрос."],
    ["内容太长", "Too long.", "長すぎます。", "내용이 너무 깁니다.", "Demasiado largo.", "Trop long.", "Zu lang.", "Слишком длинный текст."],
    ["没有这个功能", "Not available.", "この機能はありません。", "지원하지 않는 기능입니다.", "No disponible.", "Non disponible.", "Nicht verfügbar.", "Недоступно."]
  ]) WORDS[zh] = { en, ja, ko, es, fr, de, ru };

  let lang = null;
  try { lang = localStorage.getItem("lang"); } catch {}
  if (!LANGS.includes(lang)) lang = (navigator.languages ?? []).map(l => l.slice(0, 2).toLowerCase()).find(l => LANGS.includes(l)) ?? "en";

  const t = (zh, x) => (WORDS[zh]?.[lang] ?? zh).replace("{x}", x);

  // data-t：翻译里面的文字；data-ta="placeholder aria-label"：翻译这几个属性
  function apply() {
    for (const n of document.querySelectorAll("[data-ui]")) n.lang = LOCALE[lang];
    for (const n of document.querySelectorAll("[data-t]")) n.textContent = t(n.dataset.t ||= n.textContent);
    for (const n of document.querySelectorAll("[data-ta]")) {
      n.words ??= n.dataset.ta.split(" ").map(a => [a, n.getAttribute(a)]);
      for (const [a, zh] of n.words) n.setAttribute(a, t(zh));
    }
    dispatchEvent(new Event("langchange"));
  }
  window.i18n = {
    t,
    get lang() { return lang; },
    get locale() { return LOCALE[lang]; },
    set(l) {
      lang = l;
      try { localStorage.setItem("lang", l); } catch {}
      apply();
    }
  };
  addEventListener("DOMContentLoaded", apply);
})();

import { DEFAULT_SITE_DATA } from '../data/site-data.js?v=20261206';
import { GITHUB_CONFIG, LOCAL_DATA_KEY, SECRET_SEQUENCE, SOCIAL_PLATFORMS, SOCIAL_ICON_SVG } from '../core/constants.js?v=20260830b';
import {
    deepClone,
    formatBytes,
    getFlagMeta,
    makeUniqueId,
    normalizeData,
    normalizeProduct,
    normalizeRouteModules,
    normalizeSupportButton,
    normalizeSupporter,
    normalizeTeamMember,
    ROUTE_MODULE_KEYS,
    toNumber,
} from '../core/data-utils.js?v=20261206';
import { cleanUrl, escapeHtml, optimizeDiscordAvatarUrl } from '../core/dom.js?v=20260830b';
import { navigateWithRouteTransition } from '../core/site-shell.js?v=20261206';
import { createGitHubPublisher, fetchPublishedSiteData } from '../github/publisher.js';
import { FLAG_SVG, getLocaleMeta, getLocalePath, getSiteBasePath, LOCALE_ORDER, normalizeLocale } from '../i18n/config.js?v=20260830b';

const GITHUB_CONTENTS_MAX_FILE_BYTES = 25 * 1024 * 1024;
const PREVIEW_DISCORD_IMAGE_SIZE = 256;
const ROUTE_MODULE_LABELS = Object.freeze({
    ru: { player: 'Player (На игроке)', world: 'World (В мире)', utils: 'Utilities (Утилиты)', other: 'Other (Остальное)', interface: 'Interface (Интерфейс)', themes: 'Themes (Темы)' },
    en: { player: 'Player', world: 'World', utils: 'Utilities', other: 'Other', interface: 'Interface', themes: 'Themes' },
    ua: { player: 'Player (На гравці)', world: 'World (У світі)', utils: 'Utilities (Утиліти)', other: 'Other (Інше)', interface: 'Interface (Інтерфейс)', themes: 'Themes (Теми)' },
});

const ADMIN_VIEW_COPY = Object.freeze({
    ru: {
        home: { title: 'Главная', subtitle: '' },
        products: { title: 'Продукты', subtitle: 'Управление карточками, ссылками, порядком и публикацией релизов.' },
        support: { title: 'Поддержка', subtitle: 'Управление страницей donate, способами оплаты и карточками поддержавших.' },
        misc: { title: 'Прочее', subtitle: 'Команда, социальные ссылки и дополнительные настройки витрины.' },
        nav: { section: 'Навигация', ariaLabel: 'Разделы админки', brandLabel: 'Открыть витрину Aleph Studio' },
        header: { json: 'JSON', import: 'Импорт', discard: 'Откатить', apply: 'Применить', closeLabel: 'Закрыть', themeLabel: 'Переключить тему' },
        locale: { triggerLabel: 'Выбор языка', menuLabel: 'Сменить язык' },
    },
    en: {
        home: { title: 'Home', subtitle: '' },
        products: { title: 'Products', subtitle: 'Manage cards, links, order and publication state for releases.' },
        support: { title: 'Support', subtitle: 'Manage the donate route, support buttons and supporter cards.' },
        misc: { title: 'Misc', subtitle: 'Team, social links and additional showcase settings.' },
        nav: { section: 'Navigation', ariaLabel: 'Admin sections', brandLabel: 'Open Aleph Studio showcase' },
        header: { json: 'JSON', import: 'Import', discard: 'Discard', apply: 'Apply', closeLabel: 'Close', themeLabel: 'Toggle theme' },
        locale: { triggerLabel: 'Choose language', menuLabel: 'Change language' },
    },
    ua: {
        home: { title: 'Головна', subtitle: '' },
        products: { title: 'Продукти', subtitle: 'Керування картками, посиланнями, порядком та публікацією релізів.' },
        support: { title: 'Підтримка', subtitle: 'Керування donate-сторінкою, способами підтримки та картками тих, хто підтримав.' },
        misc: { title: 'Інше', subtitle: 'Команда, соціальні посилання та додаткові налаштування вітрини.' },
        nav: { section: 'Навігація', ariaLabel: 'Розділи адмінки', brandLabel: 'Відкрити вітрину Aleph Studio' },
        header: { json: 'JSON', import: 'Імпорт', discard: 'Відкотити', apply: 'Застосувати', closeLabel: 'Закрити', themeLabel: 'Перемкнути тему' },
        locale: { triggerLabel: 'Вибір мови', menuLabel: 'Змінити мову' },
    },
});

const ADMIN_MESSAGES = Object.freeze({
    ru: {
        editing: 'Редактирование',
        editingMember: 'Редактирование участника',
        noDescription: 'Нет описания',
        draft: 'Черновик',
        showcase: 'Витрина',
        enabled: 'Включено',
        draftClean: 'Без изменений',
        draftDirty: 'Нужен apply',
        draftReadyPublish: 'Готов к публикации',
        draftReadySave: 'Готов к сохранению',
        filesCount: '{0} файлов',
        prepared: 'Подготовлено',
        fileNoProduct: 'Выбери товар, чтобы привязать файл к его кнопке download.',
        fileNone: 'Файл не выбран. Можно оставить ручную ссылку выше.',
        selectProduct: 'Выбери продукт слева, чтобы открыть его рабочую область редактирования.',
        searchEmpty: 'По вашему запросу ничего не найдено.',
        noTeamCards: 'Пока нет карточек команды. Нажми «+ Участник» и собери блок «Наша команда». ',
        noSupportMethods: 'Пока нет способов поддержки. Добавь хотя бы одну кнопку для donate-страницы.',
        noSupporters: 'Пока нет карточек поддержавших. Добавь записи, чтобы собрать публичный список и топ-3.',
        selectRouteProduct: 'Выбери продукт, чтобы редактировать route-модули.',
        noRouteModules: 'В этой категории пока нет функций.',
        newProduct: 'Новый продукт',
        statusLater: 'позже',
        newMember: 'Новый участник',
        roleDefault: 'Роль',
        newSupporter: 'Новый поддержавший',
        supportLabel: 'Поддержать',
        methodN: 'Способ {0}',
        newFunction: 'Новая функция',
        dashPreviewBehind: 'Preview отстаёт от формы',
        dashPreviewSynced: 'Preview синхронизирован с черновиком',
        dashLocalUnsaved: 'Есть локальные изменения, которые ещё не сохранены',
        dashLocalFixed: 'Локальное состояние уже зафиксировано',
        dashGithubPending: 'Глобальная публикация ожидает запуска',
        dashGithubNotRequired: 'Глобальная публикация сейчас не требуется',
        dashFilesQueued: 'Файлы в очереди на загрузку',
        toastProductAdded: 'Новый продукт добавлен.',
        toastProductRemoved: 'Товар удалён из редактора.',
        toastTeamAdded: 'Новый участник добавлен.',
        toastTeamRemoved: 'Участник удалён.',
        toastDraftApplied: 'Черновик применён к странице.',
        toastDraftDiscarded: 'Черновик отменён.',
        toastJsonImported: 'JSON импортирован в редактор.',
        toastJsonExported: 'JSON выгружен.',
        toastJsonImportFailed: 'Не удалось импортировать JSON.',
        toastFileTooLarge: 'Сервис веб-публикации не принимает файлы больше 25 MB (лимит GitHub API). Файлы до 100 MB нужно добавлять через локальный git-клон.',
        toastFileQueued: 'Файл добавлен в очередь публикации.',
        toastFileRemoved: 'Файл убран из очереди публикации.',
        toastMediaReadFailed: 'Не удалось прочитать файл.',
        toastMediaUrlRequired: 'Введите ссылку на видео.',
        toastGithubSaved: 'Сохранено для всех. Данные и файлы отправлены в удалённое хранилище, сайт обновится после публикации.',
        toastGithubFailed: 'Не удалось сохранить глобально.',
        githubTokenRequired: 'Для публикации нужен пароль.',
        githubTargetMissing: 'Не удалось определить цель публикации.',
        toastSavedLocalWithFiles: 'Применено и сохранено локально. Файлы не опубликованы и останутся в очереди только до перезагрузки страницы; для общего релиза нажмите «Сохранить глобально» в этой сессии.',
        toastSavedLocal: 'Применено и сохранено локально. Изменения уже видны в этом браузере и в preview-вкладках с Главной.',
        toastSavedNoStorage: 'Изменения применены, но localStorage недоступен в этом браузере.',
        toastLocalCleared: 'Локальный черновик очищен. В этом браузере снова активна встроенная версия сайта.',
        toastLocalClearFailed: 'Не удалось очистить localStorage в этом браузере.',
        toastLocalQuotaExceeded: 'Изменения применены в памяти, но не сохранены в localStorage: превышена квота или хранилище недоступно. При перезагрузке страницы изменения будут потеряны.',
        statusCardTitle: 'Статус черновика',
        statusCardSub: 'Синхронизация, публикация и очередь загрузок',
        syncpubCardTitle: 'Публикация и синхронизация',
        syncpubCardSub: '',
        publishCardTitle: 'Глобальная публикация',
        publishCardSub: 'Введите пароль и опубликуйте черновик для всех пользователей',
        publishPasswordLabel: 'Пароль',
        publishPasswordPlaceholder: 'Введите пароль для глобальной публикации',
        publishTargetLoading: 'Цель публикации загружается…',
        publishBtn: 'Сохранить глобально',
        publishHelp: 'Apply сохраняет изменения локально в этом браузере (включая после перезагрузки). Сохранить глобально публикует данные для всех посетителей сайта (требуется пароль).',
        analyticsCardTitle: 'Аналитика сайта',
        analyticsCardSub: 'Посещения и содержимое сайта',
        analyticsRefreshAria: 'Обновить аналитику',
        analyticsVisitsHeading: 'Посещения',
        analyticsContentHeading: 'Содержимое сайта',
        analyticsVisitsToday: 'Сегодня',
        analyticsVisitsYesterday: 'Вчера',
        analyticsVisitsWeek: '7 дней',
        analyticsVisitsTotal: 'Всего',
        analyticsVisitsHint: 'Счётчик обновляется при каждом заходе посетителя на сайт. Данные публичные, без бэкенда.',
        analyticsVisitsLoading: 'Загружаем счётчик посещений…',
        analyticsVisitsFailed: 'Не удалось загрузить счётчик. Возможно, провайдер недоступен — попробуйте позже.',
        analyticsVisitsOffline: 'Сеть недоступна — счётчик появится после восстановления соединения.',
        analyticsLocales: 'Локалей',
        analyticsRoutes: 'Маршрутов',
        analyticsActiveProducts: 'Активных продуктов',
        analyticsPendingUploads: 'В очереди',
        analyticsLocalesList: 'Языки',
        analyticsRoutesList: 'Маршруты',
        analyticsLastDraft: 'Последняя правка',
        analyticsLastDraftNone: 'Без изменений',
        analyticsLastDraftAgo: '{0} назад',
        analyticsUpdated: 'Обновлено: {0}',
        analyticsRefreshed: 'Аналитика обновлена.',
        envSecondsShort: '{0} с',
        envMinutesShort: '{0} мин',
        envHoursShort: '{0} ч',
        envDaysShort: '{0} д',
        envJustNow: 'только что',
        navHomeLabel: 'Главная',
        navProductsLabel: 'Продукты',
        navSupportLabel: 'Поддержка',
        navMiscLabel: 'Прочее',
        sidebarBrandSub: 'Admin Route',
        headerLabel: 'Admin route',
        chipDirty: 'Нужен apply',
        chipSaved: 'Сохранено локально',
        productsTotal: 'Всего:',
        productsShowcase: 'Витрина:',
        productsSearchPlaceholder: 'Поиск…',
        productsAddAria: 'Добавить продукт',
        editorEmptyTitle: 'Выбери продукт слева, чтобы открыть редактор.',
        editorTitle: 'Редактирование',
        editorSubtitle: 'Поля ниже меняют черновик и обновляют карточку продукта в каталоге.',
        editorCloseAria: 'Закрыть редактор продукта',
        tabMain: 'Основное',
        tabContent: 'Контент',
        tabMedia: 'Медиа',
        tabPublish: 'Публикация',
        tabRoute: 'Route',
        fieldName: 'Название',
        fieldSlug: 'ID / якорь',
        fieldTag: 'Тег',
        fieldVersion: 'Версия',
        fieldOrder: 'Порядок',
        fieldStage: 'Стадия',
        fieldStageNone: 'Без флага',
        fieldTone: 'Цвет карточки',
        fieldToneRed: 'Красный',
        fieldToneGreen: 'Зелёный',
        fieldStatus: 'Статус',
        fieldDesc: 'Краткое описание',
        fieldInstructions: 'Инструкция (каждый пункт с новой строки)',
        fieldNote: 'Примечание',
        fieldShowcase: 'Витрина',
        fieldShowcaseToggle: 'Показывать на витрине',
        fieldShowcaseOrder: 'Порядок на витрине',
        fieldDownload: 'Download URL',
        fieldDownloadName: 'Имя файла при скачивании',
        fieldSource: 'Исходный код',
        fieldDownloadFile: 'Файл для публикации',
        fieldDownloadFileMeta: 'Файл не выбран.',
        fieldDownloadFileClear: 'Убрать файл',
        fieldAutoRedirect: 'Авто-redirect на этот route',
        fieldAutoRedirectHelp: 'Если включено, сайт сразу открывает этот продуктовый route.',
        mediaGalleryTitle: 'Галерея изображений',
        mediaGalleryHelp: 'Загружайте скриншоты и изображения продукта. Файлы автоматически конвертируются в WebP.',
        mediaImageUpload: 'Добавить изображение',
        mediaImageHelp: 'JPG, PNG или WebP до 100MB',
        mediaNoImages: 'Изображения не загружены. Загрузите первое изображение выше.',
        mediaVideoTitle: 'Видео',
        mediaVideoHelp: 'Загружайте видео-трейлеры и демонстрации продукта.',
        mediaVideoUpload: 'Добавить видео',
        mediaVideoFileHelp: 'MP4 или WebM до 100MB',
        mediaNoVideos: 'Видео не загружены.',
        fieldRouteModulesTitle: 'Модули',
        fieldRouteCategory: 'Категория',
        fieldRouteCategoryVisual: 'Визуал',
        fieldRouteCategoryParticles: 'Частицы',
        fieldRouteCategoryClient: 'Клиент',
        fieldRouteCategoryPlayer: 'На игроке',
        fieldRouteCategoryWorld: 'В мире',
        fieldRouteCategoryUtils: 'Утилиты',
        fieldRouteCategoryOther: 'Остальное',
        fieldRouteCategoryInterface: 'Интерфейс',
        fieldRouteCategoryThemes: 'Темы',
        fieldRouteAddBtn: 'Функция',
        editorDeleteBtn: 'Удалить',
        homeMetricProducts: 'Продукты',
        homeMetricFeatured: 'Витрина',
        homeMetricTeam: 'Команда',
        homeMetricSocial: 'Соц. ссылки',
        homeMetricUploads: 'Очередь загрузок',
        supportMetricMin: 'Мин. донат',
        supportMetricRole: 'Роль Discord',
        supportMetricMethods: 'Методов оплаты',
        supportMetricSupporters: 'Поддержавших',
        supportSettingsTitle: 'Базовые настройки',
        supportSettingsSub: 'Параметры публичной donate-страницы',
        supportMinAmountLabel: 'Минимальная сумма (USD)',
        supportRoleLabel: 'Название роли',
        supportButtonsColumn: 'Способы поддержки',
        supportSupportersColumn: 'Поддержавшие',
        supportAddMethod: 'Добавить',
        supportAddSupporter: 'Участник',
        miscSocialsTitle: 'Социальные ссылки',
        miscSocialsSub: 'Показываются в футере и под витриной продуктов',
        miscSocialsPreview: 'Превью кнопок',
        miscTeamEditorTitle: 'Редактор участника',
        miscTeamEditorSub: 'Заполняет публичную карточку команды на сайте',
        miscTeamEmpty: 'Выбери участника слева или создай новую карточку кнопкой «Участник».',
        miscTeamCloseAria: 'Закрыть редактор участника',
        miscTeamMember: 'Участник',
        miscTeamSubtitle: 'Поля ниже сразу редактируют командный блок в черновике.',
        miscTeamFieldName: 'Имя',
        miscTeamFieldRole: 'Роль',
        miscTeamFieldAvatar: 'Ссылка на аватар',
        miscTeamFieldOrder: 'Порядок',
        miscTeamFieldBio: 'Описание',
        miscTeamFooterNote: 'Карточка обновляет общий черновик витрины и команды.',
        miscTeamListTitle: 'Команда',
        miscTeamListSub: 'Карточки участников, порядок и краткие описания',
        miscTeamCardsCount: 'Карточек:',
        promptSelectFirst: 'Сначала выбери товар, потом прикрепляй файл.',
        confirmDeleteProduct: 'Удалить товар?',
        confirmDeleteTeamMember: 'Удалить участника команды?',
        confirmDiscard: 'Отменить все неприменённые изменения и вернуться к сохранённой версии?',
        confirmCloseUnsaved: 'Есть несохранённые изменения. Закрыть панель и потерять их?',
        confirmClearLocal: 'Очистить локальный черновик и вернуть этот браузер к встроенной версии сайта?',
        labelName: 'Имя',
        labelSortOrder: 'Порядок',
        ariaRemoveSupportMethod: 'Удалить способ поддержки',
        ariaRemoveSupporter: 'Удалить карточку поддержавшего',
        ariaRouteModuleName: 'Название функции (RU): {0} #{1}',
        ariaRouteModuleNameEn: 'Название функции (EN): {0} #{1}',
        ariaRouteModuleEnabled: 'Состояние функции: {0} #{1}',
        ariaRemoveRouteModule: 'Удалить функцию: {0} #{1}',
        routeModuleNamePlaceholderRu: 'Русское название',
        routeModuleNamePlaceholderEn: 'English name',
        lifecycleActive: 'Активно',
        lifecycleFrozen: 'Заморожено',
        lifecycleAbandoned: 'Заброшено',
    },
    en: {
        editing: 'Editing',
        editingMember: 'Editing member',
        noDescription: 'No description',
        draft: 'Draft',
        showcase: 'Showcase',
        enabled: 'Enabled',
        draftClean: 'No changes',
        draftDirty: 'Apply required',
        draftReadyPublish: 'Ready to publish',
        draftReadySave: 'Ready to save',
        filesCount: '{0} files',
        prepared: 'Prepared',
        fileNoProduct: 'Select a product to attach a file to its download button.',
        fileNone: 'No file selected. You can keep a manual link above.',
        selectProduct: 'Select a product on the left to open its editing workspace.',
        searchEmpty: 'Nothing matches your search.',
        noTeamCards: 'No team cards yet. Add a member to build the team section.',
        noSupportMethods: 'No support methods yet. Add at least one button for the donate route.',
        noSupporters: 'No supporters yet. Add cards to build the public list and top-3 block.',
        selectRouteProduct: 'Select a product to edit route modules.',
        noRouteModules: 'No functions in this category yet.',
        newProduct: 'New product',
        statusLater: 'later',
        newMember: 'New member',
        roleDefault: 'Role',
        newSupporter: 'New supporter',
        supportLabel: 'Support',
        methodN: 'Method {0}',
        newFunction: 'New function',
        dashPreviewBehind: 'Preview is behind the form state',
        dashPreviewSynced: 'Preview is synced with the draft',
        dashLocalUnsaved: 'There are local changes not saved yet',
        dashLocalFixed: 'Local state is already fixed',
        dashGithubPending: 'Global publication is pending',
        dashGithubNotRequired: 'Global publication is not required right now',
        dashFilesQueued: 'Files queued for upload',
        toastProductAdded: 'Product added.',
        toastProductRemoved: 'Product removed.',
        toastTeamAdded: 'Team member added.',
        toastTeamRemoved: 'Team member removed.',
        toastDraftApplied: 'Draft applied to the page.',
        toastDraftDiscarded: 'Draft discarded.',
        toastJsonImported: 'JSON imported into the editor.',
        toastJsonExported: 'JSON exported.',
        toastJsonImportFailed: 'Could not import JSON.',
        toastFileTooLarge: 'The web publishing service does not accept files larger than 25 MB (GitHub API limit). Files up to 100 MB must be pushed via a local git clone.',
        toastFileQueued: 'File added to the publish queue.',
        toastFileRemoved: 'File removed from the publish queue.',
        toastMediaReadFailed: 'Could not read the file.',
        toastMediaUrlRequired: 'Enter a video link.',
        toastGithubSaved: 'Saved for everyone. Content and files were pushed to remote storage.',
        toastGithubFailed: 'Could not save globally.',
        githubTokenRequired: 'A password is required to publish.',
        githubTargetMissing: 'Could not determine the publish target.',
        toastSavedLocalWithFiles: 'Applied and saved locally. Files were not published and stay queued only until this page is reloaded; use Save Globally in this session to publish them for everyone.',
        toastSavedLocal: 'Applied and saved locally. Changes are now visible in this browser and in preview tabs opened from Home.',
        toastSavedNoStorage: 'Changes were applied but localStorage is unavailable in this browser.',
        toastLocalCleared: 'Local draft cleared. The embedded site version is active again in this browser.',
        toastLocalClearFailed: 'Could not clear localStorage in this browser.',
        toastLocalQuotaExceeded: 'Changes were applied in memory but not saved to localStorage: quota exceeded or storage unavailable. Changes will be lost on page reload.',
        statusCardTitle: 'Draft status',
        statusCardSub: 'Sync, publication and upload queue',
        syncpubCardTitle: 'Publication & sync',
        syncpubCardSub: '',
        publishCardTitle: 'Global publication',
        publishCardSub: 'Enter the password and publish the draft for every visitor',
        publishPasswordLabel: 'Password',
        publishPasswordPlaceholder: 'Password for global publication',
        publishTargetLoading: 'Resolving publish target…',
        publishBtn: 'Save globally',
        publishHelp: 'Apply persists changes locally in this browser (including across reloads). Save globally publishes data for every site visitor (password required).',
        analyticsCardTitle: 'Site analytics',
        analyticsCardSub: 'Visits and content overview',
        analyticsRefreshAria: 'Refresh analytics',
        analyticsVisitsHeading: 'Visits',
        analyticsContentHeading: 'Site content',
        analyticsVisitsToday: 'Today',
        analyticsVisitsYesterday: 'Yesterday',
        analyticsVisitsWeek: '7 days',
        analyticsVisitsTotal: 'All-time',
        analyticsVisitsHint: 'The counter updates whenever a visitor opens the site. Public, no backend.',
        analyticsVisitsLoading: 'Loading visit counter…',
        analyticsVisitsFailed: 'Could not load the counter. The provider may be down — try again later.',
        analyticsVisitsOffline: 'No network — counter will appear once you are back online.',
        analyticsLocales: 'Locales',
        analyticsRoutes: 'Routes',
        analyticsActiveProducts: 'Active products',
        analyticsPendingUploads: 'Queued uploads',
        analyticsLocalesList: 'Languages',
        analyticsRoutesList: 'Routes',
        analyticsLastDraft: 'Last edit',
        analyticsLastDraftNone: 'No changes',
        analyticsLastDraftAgo: '{0} ago',
        analyticsUpdated: 'Updated: {0}',
        analyticsRefreshed: 'Analytics refreshed.',
        envSecondsShort: '{0}s',
        envMinutesShort: '{0}m',
        envHoursShort: '{0}h',
        envDaysShort: '{0}d',
        envJustNow: 'just now',
        navHomeLabel: 'Home',
        navProductsLabel: 'Products',
        navSupportLabel: 'Support',
        navMiscLabel: 'Misc',
        sidebarBrandSub: 'Admin Route',
        headerLabel: 'Admin route',
        chipDirty: 'Apply required',
        chipSaved: 'Saved locally',
        productsTotal: 'Total:',
        productsShowcase: 'Showcase:',
        productsSearchPlaceholder: 'Search…',
        productsAddAria: 'Add product',
        editorEmptyTitle: 'Pick a product on the left to open the editor.',
        editorTitle: 'Editing',
        editorSubtitle: 'Fields below mutate the draft and update the product card in the catalog.',
        editorCloseAria: 'Close product editor',
        tabMain: 'Main',
        tabContent: 'Content',
        tabMedia: 'Media',
        tabPublish: 'Publish',
        tabRoute: 'Route',
        fieldName: 'Name',
        fieldSlug: 'ID / anchor',
        fieldTag: 'Tag',
        fieldVersion: 'Version',
        fieldOrder: 'Order',
        fieldStage: 'Stage',
        fieldStageNone: 'No flag',
        fieldTone: 'Card colour',
        fieldToneRed: 'Red',
        fieldToneGreen: 'Green',
        fieldStatus: 'Status',
        fieldDesc: 'Short description',
        fieldInstructions: 'Instructions (one per line)',
        fieldNote: 'Note',
        fieldShowcase: 'Showcase',
        fieldShowcaseToggle: 'Show on the showcase',
        fieldShowcaseOrder: 'Showcase order',
        fieldDownload: 'Download URL',
        fieldDownloadName: 'Download file name',
        fieldSource: 'Source code',
        fieldDownloadFile: 'File for publication',
        fieldDownloadFileMeta: 'No file selected.',
        fieldDownloadFileClear: 'Clear file',
        fieldAutoRedirect: 'Auto-redirect to this route',
        fieldAutoRedirectHelp: 'When enabled, the site immediately opens this product route.',
        mediaGalleryTitle: 'Image Gallery',
        mediaGalleryHelp: 'Upload screenshots and product images. Files are automatically converted to WebP.',
        mediaImageUpload: 'Add image',
        mediaImageHelp: 'JPG, PNG or WebP up to 100MB',
        mediaNoImages: 'No images uploaded. Upload your first image above.',
        mediaVideoTitle: 'Videos',
        mediaVideoHelp: 'Upload video trailers and product demonstrations.',
        mediaVideoUpload: 'Add video',
        mediaVideoFileHelp: 'MP4 or WebM up to 100MB',
        mediaNoVideos: 'No videos uploaded.',
        fieldRouteModulesTitle: 'Modules',
        fieldRouteCategory: 'Category',
        fieldRouteCategoryVisual: 'Visuals',
        fieldRouteCategoryParticles: 'Particles',
        fieldRouteCategoryClient: 'Client',
        fieldRouteCategoryPlayer: 'Player',
        fieldRouteCategoryWorld: 'World',
        fieldRouteCategoryUtils: 'Utilities',
        fieldRouteCategoryOther: 'Other',
        fieldRouteCategoryInterface: 'Interface',
        fieldRouteCategoryThemes: 'Themes',
        fieldRouteAddBtn: 'Function',
        editorDeleteBtn: 'Delete',
        homeMetricProducts: 'Products',
        homeMetricFeatured: 'Showcase',
        homeMetricTeam: 'Team',
        homeMetricSocial: 'Socials',
        homeMetricUploads: 'Upload queue',
        supportMetricMin: 'Min donate',
        supportMetricRole: 'Discord role',
        supportMetricMethods: 'Payment methods',
        supportMetricSupporters: 'Supporters',
        supportSettingsTitle: 'Base settings',
        supportSettingsSub: 'Public donate page parameters',
        supportMinAmountLabel: 'Min amount (USD)',
        supportRoleLabel: 'Role name',
        supportButtonsColumn: 'Support methods',
        supportSupportersColumn: 'Supporters',
        supportAddMethod: 'Add',
        supportAddSupporter: 'Member',
        miscSocialsTitle: 'Social links',
        miscSocialsSub: 'Shown in the footer and below the product showcase',
        miscSocialsPreview: 'Button preview',
        miscTeamEditorTitle: 'Member editor',
        miscTeamEditorSub: 'Fills the public team card on the site',
        miscTeamEmpty: 'Pick a member on the left or create a new card with the “Member” button.',
        miscTeamCloseAria: 'Close member editor',
        miscTeamMember: 'Member',
        miscTeamSubtitle: 'Fields below directly edit the team block in the draft.',
        miscTeamFieldName: 'Name',
        miscTeamFieldRole: 'Role',
        miscTeamFieldAvatar: 'Avatar URL',
        miscTeamFieldOrder: 'Order',
        miscTeamFieldBio: 'Bio',
        miscTeamFooterNote: 'Card updates the showcase and team draft together.',
        miscTeamListTitle: 'Team',
        miscTeamListSub: 'Member cards, order and short bios',
        miscTeamCardsCount: 'Cards:',
        promptSelectFirst: 'Select a product first, then attach a file.',
        confirmDeleteProduct: 'Delete this product?',
        confirmDeleteTeamMember: 'Delete this team member?',
        confirmDiscard: 'Discard all unsaved changes and return to the saved version?',
        confirmCloseUnsaved: 'There are unsaved changes. Close the panel and lose them?',
        confirmClearLocal: 'Clear the local draft and return this browser to the embedded site version?',
        labelName: 'Name',
        labelSortOrder: 'Sort order',
        ariaRemoveSupportMethod: 'Remove support method',
        ariaRemoveSupporter: 'Remove supporter card',
        ariaRouteModuleName: 'Function name (RU): {0} #{1}',
        ariaRouteModuleNameEn: 'Function name (EN): {0} #{1}',
        ariaRouteModuleEnabled: 'Function state: {0} #{1}',
        ariaRemoveRouteModule: 'Remove function: {0} #{1}',
        routeModuleNamePlaceholderRu: 'Russian name',
        routeModuleNamePlaceholderEn: 'English name',
        lifecycleActive: 'Active',
        lifecycleFrozen: 'Frozen',
        lifecycleAbandoned: 'Abandoned',
    },
    ua: {
        editing: 'Редагування',
        editingMember: 'Редагування учасника',
        noDescription: 'Немає опису',
        draft: 'Чернетка',
        showcase: 'Вітрина',
        enabled: 'Увімкнено',
        draftClean: 'Без змін',
        draftDirty: 'Потрібно застосувати',
        draftReadyPublish: 'Готово до публікації',
        draftReadySave: 'Готово до збереження',
        filesCount: '{0} файлів',
        prepared: 'Підготовлено',
        fileNoProduct: 'Вибери продукт, щоб прив\u2019язати файл до його кнопки download.',
        fileNone: 'Файл не вибрано. Можна залишити ручне посилання вище.',
        selectProduct: 'Вибери продукт ліворуч, щоб відкрити його робочу область редагування.',
        searchEmpty: 'За запитом нічого не знайдено.',
        noTeamCards: 'Поки немає карток команди. Додай учасника, щоб зібрати блок команди.',
        noSupportMethods: 'Поки немає способів підтримки. Додай хоча б одну кнопку для donate-сторінки.',
        noSupporters: 'Поки немає карток підтримувачів. Додай записи, щоб зібрати публічний список і топ-3.',
        selectRouteProduct: 'Оберіть продукт, щоб редагувати route-модулі.',
        noRouteModules: 'У цій категорії ще немає функцій.',
        newProduct: 'Новий продукт',
        statusLater: 'пізніше',
        newMember: 'Новий учасник',
        roleDefault: 'Роль',
        newSupporter: 'Новий підтримувач',
        supportLabel: 'Підтримати',
        methodN: 'Спосіб {0}',
        newFunction: 'Нова функція',
        dashPreviewBehind: 'Preview відстає від форми',
        dashPreviewSynced: 'Preview синхронізований із чернеткою',
        dashLocalUnsaved: 'Є локальні зміни, які ще не збережені',
        dashLocalFixed: 'Локальний стан уже зафіксований',
        dashGithubPending: 'Глобальна публікація очікує запуску',
        dashGithubNotRequired: 'Глобальна публікація зараз не потрібна',
        dashFilesQueued: 'Файли в черзі на завантаження',
        toastProductAdded: 'Продукт додано.',
        toastProductRemoved: 'Продукт видалено.',
        toastTeamAdded: 'Учасника додано.',
        toastTeamRemoved: 'Учасника видалено.',
        toastDraftApplied: 'Чернетку застосовано до сторінки.',
        toastDraftDiscarded: 'Чернетку скасовано.',
        toastJsonImported: 'JSON імпортовано в редактор.',
        toastJsonExported: 'JSON експортовано.',
        toastJsonImportFailed: 'Не вдалося імпортувати JSON.',
        toastFileTooLarge: 'Сервіс веб-публікації не приймає файли більше 25 MB (ліміт GitHub API). Файли до 100 MB потрібно додавати через локальний git-клон.',
        toastFileQueued: 'Файл додано до черги публікації.',
        toastFileRemoved: 'Файл прибрано з черги публікації.',
        toastMediaReadFailed: 'Не вдалося прочитати файл.',
        toastMediaUrlRequired: 'Введіть посилання на відео.',
        toastGithubSaved: 'Збережено для всіх. Дані та файли відправлено до віддаленого сховища.',
        toastGithubFailed: 'Не вдалося зберегти глобально.',
        githubTokenRequired: 'Для публікації потрібен пароль.',
        githubTargetMissing: 'Не вдалося визначити ціль публікації.',
        toastSavedLocalWithFiles: 'Застосовано та збережено локально. Файли не опубліковані й залишаться в черзі лише до перезавантаження сторінки; для спільного релізу натисніть «Зберегти глобально» в цій сесії.',
        toastSavedLocal: 'Застосовано та збережено локально. Зміни вже видно в цьому браузері та у preview-вкладках з Головної.',
        toastSavedNoStorage: 'Зміни застосовані, але localStorage недоступний у цьому браузері.',
        toastLocalCleared: 'Локальну чернетку очищено. У цьому браузері знову активна вбудована версія сайту.',
        toastLocalClearFailed: 'Не вдалося очистити localStorage у цьому браузері.',
        toastLocalQuotaExceeded: 'Зміни застосовані в пам\'яті, але не збережені в localStorage: перевищено квоту або сховище недоступне. При перезавантаженні сторінки зміни будуть втрачені.',
        statusCardTitle: 'Статус чернетки',
        statusCardSub: 'Синхронізація, публікація та черга завантажень',
        syncpubCardTitle: 'Публікація та синхронізація',
        syncpubCardSub: '',
        publishCardTitle: 'Глобальна публікація',
        publishCardSub: 'Введіть пароль і опублікуйте чернетку для всіх відвідувачів',
        publishPasswordLabel: 'Пароль',
        publishPasswordPlaceholder: 'Пароль для глобальної публікації',
        publishTargetLoading: 'Ціль публікації завантажується…',
        publishBtn: 'Зберегти глобально',
        publishHelp: 'Apply зберігає зміни локально в цьому браузері (включно після перезавантаження). Зберегти глобально публікує дані для всіх відвідувачів сайту (потрібен пароль).',
        analyticsCardTitle: 'Аналітика сайту',
        analyticsCardSub: 'Відвідування та вміст сайту',
        analyticsRefreshAria: 'Оновити аналітику',
        analyticsVisitsHeading: 'Відвідування',
        analyticsContentHeading: 'Вміст сайту',
        analyticsVisitsToday: 'Сьогодні',
        analyticsVisitsYesterday: 'Учора',
        analyticsVisitsWeek: '7 днів',
        analyticsVisitsTotal: 'Усього',
        analyticsVisitsHint: 'Лічильник оновлюється з кожним заходом відвідувача. Дані публічні, без бекенду.',
        analyticsVisitsLoading: 'Завантажуємо лічильник відвідувань…',
        analyticsVisitsFailed: 'Не вдалося завантажити лічильник. Можливо, провайдер недоступний — спробуйте пізніше.',
        analyticsVisitsOffline: 'Мережа недоступна — лічильник зʼявиться після відновлення зʼєднання.',
        analyticsLocales: 'Локалей',
        analyticsRoutes: 'Маршрутів',
        analyticsActiveProducts: 'Активних продуктів',
        analyticsPendingUploads: 'У черзі',
        analyticsLocalesList: 'Мови',
        analyticsRoutesList: 'Маршрути',
        analyticsLastDraft: 'Остання правка',
        analyticsLastDraftNone: 'Без змін',
        analyticsLastDraftAgo: '{0} тому',
        analyticsUpdated: 'Оновлено: {0}',
        analyticsRefreshed: 'Аналітику оновлено.',
        envSecondsShort: '{0} с',
        envMinutesShort: '{0} хв',
        envHoursShort: '{0} год',
        envDaysShort: '{0} д',
        envJustNow: 'щойно',
        navHomeLabel: 'Головна',
        navProductsLabel: 'Продукти',
        navSupportLabel: 'Підтримка',
        navMiscLabel: 'Інше',
        sidebarBrandSub: 'Admin Route',
        headerLabel: 'Admin route',
        chipDirty: 'Потрібно застосувати',
        chipSaved: 'Збережено локально',
        productsTotal: 'Усього:',
        productsShowcase: 'Вітрина:',
        productsSearchPlaceholder: 'Пошук…',
        productsAddAria: 'Додати продукт',
        editorEmptyTitle: 'Вибери продукт ліворуч, щоб відкрити редактор.',
        editorTitle: 'Редагування',
        editorSubtitle: 'Поля нижче змінюють чернетку та оновлюють картку продукту в каталозі.',
        editorCloseAria: 'Закрити редактор продукту',
        tabMain: 'Основне',
        tabContent: 'Контент',
        tabMedia: 'Медіа',
        tabPublish: 'Публікація',
        tabRoute: 'Route',
        fieldName: 'Назва',
        fieldSlug: 'ID / якір',
        fieldTag: 'Тег',
        fieldVersion: 'Версія',
        fieldOrder: 'Порядок',
        fieldStage: 'Стадія',
        fieldStageNone: 'Без прапора',
        fieldTone: 'Колір картки',
        fieldToneRed: 'Червоний',
        fieldToneGreen: 'Зелений',
        fieldStatus: 'Статус',
        fieldDesc: 'Короткий опис',
        fieldInstructions: 'Інструкція (кожен пункт з нового рядка)',
        fieldNote: 'Примітка',
        fieldShowcase: 'Вітрина',
        fieldShowcaseToggle: 'Показувати на вітрині',
        fieldShowcaseOrder: 'Порядок на вітрині',
        fieldDownload: 'Download URL',
        fieldDownloadName: 'Імʼя файлу для скачування',
        fieldSource: 'Сирці',
        fieldDownloadFile: 'Файл для публікації',
        fieldDownloadFileMeta: 'Файл не вибрано.',
        fieldDownloadFileClear: 'Прибрати файл',
        fieldAutoRedirect: 'Авто-redirect на цей route',
        fieldAutoRedirectHelp: 'Якщо увімкнено, сайт одразу відкриває цей продуктовий route.',
        mediaGalleryTitle: 'Галерея зображень',
        mediaGalleryHelp: 'Завантажуйте скріншоти та зображення продукту. Файли автоматично конвертуються в WebP.',
        mediaImageUpload: 'Додати зображення',
        mediaImageHelp: 'JPG, PNG або WebP до 100MB',
        mediaNoImages: 'Зображення не завантажені. Завантажте перше зображення вище.',
        mediaVideoTitle: 'Відео',
        mediaVideoHelp: 'Завантажуйте відео-трейлери та демонстрації продукту.',
        mediaVideoUpload: 'Додати відео',
        mediaVideoFileHelp: 'MP4 або WebM до 100MB',
        mediaNoVideos: 'Відео не завантажені.',
        fieldRouteModulesTitle: 'Модулі',
        fieldRouteCategory: 'Категорія',
        fieldRouteCategoryVisual: 'Візуал',
        fieldRouteCategoryParticles: 'Частинки',
        fieldRouteCategoryClient: 'Клієнт',
        fieldRouteCategoryPlayer: 'На гравці',
        fieldRouteCategoryWorld: 'У світі',
        fieldRouteCategoryUtils: 'Утиліти',
        fieldRouteCategoryOther: 'Інше',
        fieldRouteCategoryInterface: 'Інтерфейс',
        fieldRouteCategoryThemes: 'Теми',
        fieldRouteAddBtn: 'Функція',
        editorDeleteBtn: 'Видалити',
        homeMetricProducts: 'Продукти',
        homeMetricFeatured: 'Вітрина',
        homeMetricTeam: 'Команда',
        homeMetricSocial: 'Соц. посилання',
        homeMetricUploads: 'Черга завантажень',
        supportMetricMin: 'Мін. донат',
        supportMetricRole: 'Роль Discord',
        supportMetricMethods: 'Способів оплати',
        supportMetricSupporters: 'Підтримувачів',
        supportSettingsTitle: 'Базові налаштування',
        supportSettingsSub: 'Параметри публічної donate-сторінки',
        supportMinAmountLabel: 'Мінімальна сума (USD)',
        supportRoleLabel: 'Назва ролі',
        supportButtonsColumn: 'Способи підтримки',
        supportSupportersColumn: 'Підтримувачі',
        supportAddMethod: 'Додати',
        supportAddSupporter: 'Учасник',
        miscSocialsTitle: 'Соціальні посилання',
        miscSocialsSub: 'Показуються у футері та під вітриною продуктів',
        miscSocialsPreview: 'Превʼю кнопок',
        miscTeamEditorTitle: 'Редактор учасника',
        miscTeamEditorSub: 'Заповнює публічну картку команди на сайті',
        miscTeamEmpty: 'Вибери учасника ліворуч або створи нову картку кнопкою «Учасник».',
        miscTeamCloseAria: 'Закрити редактор учасника',
        miscTeamMember: 'Учасник',
        miscTeamSubtitle: 'Поля нижче одразу редагують командний блок у чернетці.',
        miscTeamFieldName: 'Імʼя',
        miscTeamFieldRole: 'Роль',
        miscTeamFieldAvatar: 'Посилання на аватар',
        miscTeamFieldOrder: 'Порядок',
        miscTeamFieldBio: 'Опис',
        miscTeamFooterNote: 'Картка оновлює загальну чернетку вітрини та команди.',
        miscTeamListTitle: 'Команда',
        miscTeamListSub: 'Картки учасників, порядок і короткі описи',
        miscTeamCardsCount: 'Карток:',
        promptSelectFirst: 'Спочатку вибери продукт, а потім прикріплюй файл.',
        confirmDeleteProduct: 'Видалити цей продукт?',
        confirmDeleteTeamMember: 'Видалити цього учасника команди?',
        confirmDiscard: 'Скасувати всі незбережені зміни й повернутися до збереженої версії?',
        confirmCloseUnsaved: 'Є незбережені зміни. Закрити панель і втратити їх?',
        confirmClearLocal: 'Очистити локальну чернетку та повернути цей браузер до вбудованої версії сайту?',
        labelName: 'Ім\'я',
        labelSortOrder: 'Порядок',
        ariaRemoveSupportMethod: 'Видалити спосіб підтримки',
        ariaRemoveSupporter: 'Видалити картку підтримувача',
        ariaRouteModuleName: 'Назва функції (RU): {0} #{1}',
        ariaRouteModuleNameEn: 'Назва функції (EN): {0} #{1}',
        ariaRouteModuleEnabled: 'Стан функції: {0} #{1}',
        ariaRemoveRouteModule: 'Видалити функцію: {0} #{1}',
        routeModuleNamePlaceholderRu: 'Російська назва',
        routeModuleNamePlaceholderEn: 'English name',
        lifecycleActive: 'Активно',
        lifecycleFrozen: 'Заморожено',
        lifecycleAbandoned: 'Покинуто',
    },
});

/** Look up an admin UI message by key, with optional `{0}`, `{1}` placeholders. */
function getMsg(locale, key, ...args) {
    const text = (ADMIN_MESSAGES[locale] || ADMIN_MESSAGES.ru)[key] || ADMIN_MESSAGES.ru[key] || key;
    return args.length ? text.replace(/\{(\d+)}/g, (_, i) => args[+i] ?? '') : text;
}

function storageGet(key) {
    try {
        return window.localStorage.getItem(key);
    } catch {
        return null;
    }
}

function storageSet(key, value) {
    try {
        window.localStorage.setItem(key, value);
        return true;
    } catch {
        return false;
    }
}

function storageRemove(key) {
    try {
        window.localStorage.removeItem(key);
        return true;
    } catch {
        return false;
    }
}

function serializeData(value) {
    return JSON.stringify(normalizeData(value));
}

let _editorIdSeq = 0;

function sanitizeFileSegment(value, fallback = 'file') {
    const safe = String(value || '')
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return safe || fallback;
}

function buildProductUploadRelativePath(product, fileName) {
    const safeId = sanitizeFileSegment(product.id || product.title, 'product');
    const safeVersion = sanitizeFileSegment(product.version, '');
    const safeFileName = sanitizeFileSegment(fileName, 'download.bin');
    const extIndex = safeFileName.lastIndexOf('.');
    const baseName = extIndex > 0 ? safeFileName.slice(0, extIndex) : safeFileName;
    const extension = extIndex > 0 ? safeFileName.slice(extIndex) : '';
    const versionPart = safeVersion ? `-${safeVersion}` : '';
    return `assets/files/${safeId}${versionPart}-${baseName}${extension}`.replace(/--+/g, '-');
}

function isValidListIndex(list, index) {
    return Array.isArray(list) && Number.isInteger(index) && index >= 0 && index < list.length;
}

function removeIndexedItem(list, index) {
    if (!isValidListIndex(list, index)) return false;
    list.splice(index, 1);
    return true;
}

function clampDiscordPreviewImageSize(urlText) {
    return optimizeDiscordAvatarUrl(urlText, PREVIEW_DISCORD_IMAGE_SIZE);
}

function resolvePreviewImageUrl(value) {
    const text = String(value || '').trim();
    if (!text) return '';

    const externalUrl = cleanUrl(text);
    if (externalUrl) {
        return clampDiscordPreviewImageSize(externalUrl);
    }

    if (text.startsWith('#') || /^[a-z][a-z0-9+.-]*:/i.test(text)) {
        return '';
    }

    const siteBaseUrl = new URL('../', window.location.href);
    const normalizedPath = text.replace(/^\.\//, '');

    try {
        return clampDiscordPreviewImageSize(new URL(normalizedPath, siteBaseUrl).toString());
    } catch {
        return '';
    }
}

function normalizeSocials(raw, fallback = DEFAULT_SITE_DATA.socials) {
    return {
        youtube: cleanUrl(raw?.youtube || fallback?.youtube || ''),
        discord: cleanUrl(raw?.discord || fallback?.discord || ''),
        telegram: cleanUrl(raw?.telegram || fallback?.telegram || ''),
    };
}

function getTeamInitials(name) {
    return String(name || '')
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || 'TM';
}

function renderTeamAvatar(member, className) {
    const avatarSrc = resolvePreviewImageUrl(member.avatarUrl);
    if (avatarSrc) {
        return `<div class="${className}" aria-hidden="true"><img src="${escapeHtml(avatarSrc)}" alt="" loading="lazy" decoding="async" width="44" height="44"></div>`;
    }
    return `<div class="${className}" aria-hidden="true">${escapeHtml(getTeamInitials(member.name))}</div>`;
}

function renderSocialIcon(kind) {
    return SOCIAL_ICON_SVG[kind] || SOCIAL_ICON_SVG.telegram;
}

function getAdminCopy(locale) {
    return ADMIN_VIEW_COPY[locale] || ADMIN_VIEW_COPY.ru;
}

export function createEditorController({ renderSite, showToast, locale = 'ru' }) {
    const normalizedLocale = normalizeLocale(locale);
    const copy = getAdminCopy(normalizedLocale);
    const msg = (key, ...args) => getMsg(normalizedLocale, key, ...args);
    const isStandaloneAdminPage = document.body.dataset.adminPage === 'true';
    const isEmbeddedAdminPage = window.top !== window;
    const siteBaseUrl = new URL(getSiteBasePath(window.location.pathname), window.location.origin);
    const buildAdminRouteHref = (targetLocale = normalizedLocale) => new URL(
        `${getLocalePath(normalizeLocale(targetLocale)).replace(/^\//, '')}admin/`,
        siteBaseUrl,
    ).toString();
    const adminHomeHref = new URL(
        getLocalePath(normalizedLocale).replace(/^\//, ''),
        siteBaseUrl,
    ).toString();

    const editorOverlayEl = document.getElementById('editorOverlay');
    const editorAccessTriggerEl = document.getElementById('editorAccessTrigger') || document.getElementById('logoLink');
    const editorAdminTitleEl = document.getElementById('editorAdminTitle');
    const editorAdminSubtitleEl = document.getElementById('editorAdminSubtitle');
    const homeViewEl = document.getElementById('homeView');
    const productsViewEl = document.getElementById('productsView');
    const supportViewEl = document.getElementById('supportView');
    const miscViewEl = document.getElementById('miscView');
    const homeDraftSummaryEl = document.getElementById('homeDraftSummary');
    const homeProductsCountEl = document.getElementById('homeProductsCount');
    const homeFeaturedCountEl = document.getElementById('homeFeaturedCount');
    const homeTeamCountEl = document.getElementById('homeTeamCount');
    const homeSocialCountEl = document.getElementById('homeSocialCount');
    const homeUploadsCountEl = document.getElementById('homeUploadsCount');
    const editorProductGridEl = document.getElementById('editorProductGrid');
    const editorEmptyStateEl = document.getElementById('editorEmptyState');
    const editorPanelEl = document.getElementById('editor');
    const editorTitleEl = document.getElementById('editorTitle');
    const editorSearchEl = document.getElementById('editorSearchInput');
    const editorTotalCountEl = document.getElementById('editorTotalCount');
    const editorShowcaseCountEl = document.getElementById('editorShowcaseCount');
    const addProductBtnEl = document.getElementById('addProductBtn');
    const addTeamMemberBtnEl = document.getElementById('addTeamMemberBtn');
    const draftStateChipEl = document.getElementById('draftStateChip');
    const draftStateTextEl = document.getElementById('draftStateText');
    const applyDraftBtnEl = document.getElementById('applyDraftBtn');
    const discardDraftBtnEl = document.getElementById('discardDraftBtn');
    const homeApplyDraftBtnEl = document.getElementById('homeApplyDraftBtn');
    const homeDiscardDraftBtnEl = document.getElementById('homeDiscardDraftBtn');
    const refreshAnalyticsBtnEl = document.getElementById('refreshAnalyticsBtn');
    const analyticsVisitsTodayEl = document.getElementById('analyticsVisitsToday');
    const analyticsVisitsYesterdayEl = document.getElementById('analyticsVisitsYesterday');
    const analyticsVisitsWeekEl = document.getElementById('analyticsVisitsWeek');
    const analyticsVisitsTotalEl = document.getElementById('analyticsVisitsTotal');
    const analyticsVisitsHintEl = document.getElementById('analyticsVisitsHint');
    const analyticsLocalesEl = document.getElementById('analyticsLocales');
    const analyticsRoutesEl = document.getElementById('analyticsRoutes');
    const analyticsActiveProductsEl = document.getElementById('analyticsActiveProducts');
    const analyticsPendingUploadsEl = document.getElementById('analyticsPendingUploads');
    const analyticsLocalesListEl = document.getElementById('analyticsLocalesList');
    const analyticsRoutesListEl = document.getElementById('analyticsRoutesList');
    const analyticsLastDraftEl = document.getElementById('analyticsLastDraft');
    const analyticsUpdatedEl = document.getElementById('analyticsUpdated');
    const closeProductEditorBtnEl = document.getElementById('closeProductEditorBtn');
    const deleteProductBtnEl = document.getElementById('deleteProductBtn');
    const editorFieldNameEl = document.getElementById('f-name');
    const editorFieldSlugEl = document.getElementById('f-slug');
    const editorFieldTagEl = document.getElementById('f-tag');
    const editorFieldVersionEl = document.getElementById('f-version');
    const editorFieldOrderEl = document.getElementById('f-order');
    const editorFieldStageEl = document.getElementById('f-stage');
    const editorFieldToneEl = document.getElementById('f-tone');
    const editorFieldStatusEl = document.getElementById('f-status');
    const editorFieldDescEl = document.getElementById('f-desc');
    const editorFieldInstructionsEl = document.getElementById('f-instructions');
    const editorFieldNoteEl = document.getElementById('f-note');
    const editorFieldShowcaseEl = document.getElementById('f-showcase');
    const editorFieldShowcaseOrderEl = document.getElementById('f-showcase-order');
    const editorFieldDownloadEl = document.getElementById('f-download');
    const editorFieldDownloadNameEl = document.getElementById('f-download-name');
    const editorFieldDownloadFileEl = document.getElementById('f-download-file');
    const editorFieldDownloadFileMetaEl = document.getElementById('f-download-file-meta');
    const clearDownloadFileBtnEl = document.getElementById('clearDownloadFileBtn');
    const editorFieldSourceEl = document.getElementById('f-source');
    const editorFieldAutoRouteRedirectEl = document.getElementById('f-auto-route-redirect');
    const routeModuleCategoryEl = document.getElementById('route-module-category');
    const routeModuleListEl = document.getElementById('routeModuleList');
    const addRouteModuleBtnEl = document.getElementById('addRouteModuleBtn');
    const supportMinAmountEl = document.getElementById('supportMinAmount');
    const supportRoleNameEl = document.getElementById('supportRoleName');
    const supportButtonsListEl = document.getElementById('supportButtonsList');
    const addSupportButtonBtnEl = document.getElementById('addSupportButtonBtn');
    const supportersAdminListEl = document.getElementById('supportersAdminList');
    const addSupporterBtnEl = document.getElementById('addSupporterBtn');
    const supportSummaryMinAmountEl = document.getElementById('supportSummaryMinAmount');
    const supportSummaryRoleNameEl = document.getElementById('supportSummaryRoleName');
    const supportButtonsCountEl = document.getElementById('supportButtonsCount');
    const supportSupportersCountEl = document.getElementById('supportSupportersCount');
    const socialYoutubeEl = document.getElementById('socialYoutube');
    const socialDiscordEl = document.getElementById('socialDiscord');
    const socialTelegramEl = document.getElementById('socialTelegram');
    const editorSocialPreviewEl = document.getElementById('editorSocialPreview');
    const teamMemberCountEl = document.getElementById('teamMemberCount');
    const teamGridEl = document.getElementById('teamGrid');
    const teamEditorEl = document.getElementById('teamEditor');
    const teamEditorEmptyEl = document.getElementById('teamEditorEmpty');
    const teamEditorTitleEl = document.getElementById('teamEditorTitle');
    const closeTeamEditorBtnEl = document.getElementById('closeTeamEditorBtn');
    const deleteTeamMemberBtnEl = document.getElementById('deleteTeamMemberBtn');
    const teamFieldNameEl = document.getElementById('team-name');
    const teamFieldRoleEl = document.getElementById('team-role');
    const teamFieldAvatarEl = document.getElementById('team-avatar');
    const teamFieldOrderEl = document.getElementById('team-order');
    const teamFieldBioEl = document.getElementById('team-bio');
    const exportJsonBtnEl = document.getElementById('exportJsonBtn');
    const importJsonBtnEl = document.getElementById('importJsonBtn');
    const importJsonInputEl = document.getElementById('importJsonInput');
    const saveGithubBtnEl = document.getElementById('saveGithubBtn');
    const localeSwitcherEl = document.getElementById('localeSwitcher');
    const localeSwitcherTriggerEl = document.getElementById('localeSwitcherTrigger');
    const localeSwitcherFlagEl = document.getElementById('localeSwitcherFlag');
    const localeSwitcherLabelEl = document.getElementById('localeSwitcherLabel');
    const localeSwitcherMenuEl = document.getElementById('localeSwitcherMenu');
    const mediaImageInputEl = document.getElementById('f-media-image');
    const mediaVideoInputEl = document.getElementById('f-media-video');
    const mediaVideoUrlInputEl = document.getElementById('f-media-video-url');
    const mediaVideoUrlBtnEl = document.getElementById('f-media-video-url-btn');
    const mediaGalleryListEl = document.getElementById('mediaGalleryList');
    const mediaVideoListEl = document.getElementById('mediaVideoList');

    if (!editorOverlayEl || !editorAdminTitleEl || !editorAdminSubtitleEl || !editorProductGridEl || !editorPanelEl) {
        return {
            async initialize() {},
        };
    }

    let savedSiteData = deepClone(DEFAULT_SITE_DATA);
    let siteData = deepClone(DEFAULT_SITE_DATA);
    let editorData = deepClone(DEFAULT_SITE_DATA);
    let editorSelectedIndex = -1;
    let teamSelectedIndex = -1;
    let editorActiveTab = 'tab-main';
    let editorActiveView = 'home';
    let editorSearchQuery = '';
    let sequenceBuffer = [];
    let editorAccessArmed = false;
    let editorAccessTimer = null;
    const pendingProductUploads = new Map();
    const adminViewLinks = Array.from(document.querySelectorAll('[data-admin-view]'));
    let editorGridRenderFrame = 0;
    let teamGridRenderFrame = 0;

    if (editorEmptyStateEl) {
        editorEmptyStateEl.textContent = msg('selectProduct');
    }

    /* ── Apply locale to static admin HTML elements ────────── */
    (function applyAdminStaticCopy() {
        document.documentElement.lang = normalizedLocale === 'ua' ? 'uk' : normalizedLocale;
        document.title = `Aleph Studio — ${copy.home.title}`;

        /* Sidebar nav labels — reuse view titles from ADMIN_VIEW_COPY */
        adminViewLinks.forEach((link) => {
            const view = link.dataset.adminView;
            const label = link.querySelector('.dash-nav-label');
            if (label && copy[view]) label.textContent = copy[view].title;
        });

        /* Nav section heading & aria */
        const navSection = document.querySelector('.dash-nav-section');
        if (navSection) navSection.textContent = copy.nav.section;
        const navEl = document.querySelector('.dash-nav');
        if (navEl) navEl.setAttribute('aria-label', copy.nav.ariaLabel);

        /* Brand link locale */
        const brandLink = document.querySelector('.dash-brand');
        if (brandLink?.tagName === 'A') {
            brandLink.href = adminHomeHref;
            brandLink.setAttribute('aria-label', copy.nav.brandLabel);
        }

        /* Header action buttons */
        const btnTextMap = {
            exportJsonBtn:  copy.header.json,
            importJsonBtn:  copy.header.import,
            discardDraftBtn: copy.header.discard,
            applyDraftBtn:  copy.header.apply,
        };
        for (const [id, text] of Object.entries(btnTextMap)) {
            const btn = document.getElementById(id);
            if (!btn) continue;
            const textNode = [...btn.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).pop();
            if (textNode) textNode.textContent = ` ${text} `;
        }

        /* Close button aria */
        const closeBtn = document.querySelector('.dash-btn-icon[data-close-editor]');
        if (closeBtn) closeBtn.setAttribute('aria-label', copy.header.closeLabel);

        /* Theme toggle aria */
        const themeBtn = document.getElementById('themeBtn');
        if (themeBtn) themeBtn.setAttribute('aria-label', copy.header.themeLabel);

        if (localeSwitcherTriggerEl) localeSwitcherTriggerEl.setAttribute('aria-label', copy.locale.triggerLabel);
        if (localeSwitcherMenuEl) localeSwitcherMenuEl.setAttribute('aria-label', copy.locale.menuLabel);

        const lifecycleLabels = {
            active: msg('lifecycleActive'),
            frozen: msg('lifecycleFrozen'),
            abandoned: msg('lifecycleAbandoned'),
        };
        [editorFieldTagEl, editorFieldStatusEl].forEach((select) => {
            if (!(select instanceof HTMLSelectElement)) return;
            Array.from(select.options).forEach((option) => {
                if (lifecycleLabels[option.value]) {
                    option.textContent = lifecycleLabels[option.value];
                }
            });
        });

        /* ── Generic data-admin-i18n traversal ─────────────── */
        document.querySelectorAll('[data-admin-i18n]').forEach((el) => {
            const key = el.getAttribute('data-admin-i18n');
            if (!key) return;
            const value = msg(key);
            if (!value) return;
            el.textContent = value;
        });
        document.querySelectorAll('[data-admin-i18n-placeholder]').forEach((el) => {
            const key = el.getAttribute('data-admin-i18n-placeholder');
            if (!key || !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return;
            const value = msg(key);
            if (!value) return;
            el.placeholder = value;
        });
        document.querySelectorAll('[data-admin-i18n-aria]').forEach((el) => {
            const key = el.getAttribute('data-admin-i18n-aria');
            if (!key) return;
            const value = msg(key);
            if (!value) return;
            el.setAttribute('aria-label', value);
        });
    })();

    (function initAdminLocaleSwitcher() {
        if (!localeSwitcherEl || !localeSwitcherTriggerEl || !localeSwitcherFlagEl || !localeSwitcherLabelEl || !localeSwitcherMenuEl) {
            return;
        }

        const currentMeta = getLocaleMeta(normalizedLocale);
        if (currentMeta) {
            localeSwitcherFlagEl.innerHTML = FLAG_SVG[normalizedLocale];
            localeSwitcherLabelEl.textContent = currentMeta.shortLabel;
        }

        const getAdminLocaleHref = (targetLocale) => buildAdminRouteHref(targetLocale);

        localeSwitcherMenuEl.textContent = '';
        LOCALE_ORDER.forEach((targetLocale) => {
            const meta = getLocaleMeta(targetLocale);
            if (!meta) return;

            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'locale-option';
            button.setAttribute('role', 'menuitemradio');
            button.setAttribute('aria-checked', String(targetLocale === normalizedLocale));

            const flagSpan = document.createElement('span');
            flagSpan.className = 'locale-option__flag';
            flagSpan.innerHTML = FLAG_SVG[targetLocale];

            const copyDiv = document.createElement('span');
            copyDiv.className = 'locale-option__copy';

            const labelSpan = document.createElement('span');
            labelSpan.className = 'locale-option__label';
            labelSpan.textContent = meta.label;

            const codeSpan = document.createElement('span');
            codeSpan.className = 'locale-option__code';
            codeSpan.textContent = meta.shortLabel;

            copyDiv.append(labelSpan, codeSpan);
            button.append(flagSpan, copyDiv);
            button.addEventListener('click', () => {
                navigateAdminRoute(getAdminLocaleHref(targetLocale), { instant: true });
            });
            localeSwitcherMenuEl.append(button);
        });

        let switcherOpen = false;

        const closeSwitcher = () => {
            switcherOpen = false;
            localeSwitcherTriggerEl.setAttribute('aria-expanded', 'false');
            localeSwitcherMenuEl.hidden = true;
        };

        const openSwitcher = () => {
            switcherOpen = true;
            localeSwitcherTriggerEl.setAttribute('aria-expanded', 'true');
            localeSwitcherMenuEl.hidden = false;
        };

        localeSwitcherTriggerEl.addEventListener('click', () => {
            if (switcherOpen) {
                closeSwitcher();
            } else {
                openSwitcher();
            }
        });

        document.addEventListener('click', (event) => {
            if (!(event.target instanceof Node)) return;
            if (!localeSwitcherEl.contains(event.target)) {
                closeSwitcher();
            }
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') closeSwitcher();
        });
    })();

    function emitToast(message, kind = 'info') {
        if (typeof showToast === 'function') showToast(message, kind);
    }

    function navigateAdminRoute(nextHref, options = {}) {
        if (!nextHref) return;

        if (isEmbeddedAdminPage) {
            try {
                if (options.replace) {
                    window.top.location.replace(nextHref);
                } else {
                    window.top.location.assign(nextHref);
                }
                return;
            } catch {
                /* fall back to local navigation */
            }
        }

        navigateWithRouteTransition(nextHref, options);
    }

    function scheduleEditorGridRender() {
        if (editorGridRenderFrame) return;
        editorGridRenderFrame = window.requestAnimationFrame(() => {
            editorGridRenderFrame = 0;
            renderEditorGrid();
        });
    }

    function scheduleTeamGridRender() {
        if (teamGridRenderFrame) return;
        teamGridRenderFrame = window.requestAnimationFrame(() => {
            teamGridRenderFrame = 0;
            renderTeamGrid();
        });
    }

    function hasStagedUploads() {
        return pendingProductUploads.size > 0;
    }

    let _draftStateCache = null;
    let _draftStateCacheRaf = 0;
    let _syncDraftRaf = 0;
    let _draftEditingArmed = false;

    function scheduleSyncDraftControls() {
        if (!_syncDraftRaf) {
            _syncDraftRaf = requestAnimationFrame(() => {
                _syncDraftRaf = 0;
                syncDraftControls();
            });
        }
    }

    function invalidateDraftState() {
        _draftStateCache = null;
        if (_draftStateCacheRaf) {
            cancelAnimationFrame(_draftStateCacheRaf);
            _draftStateCacheRaf = 0;
        }
        if (_draftEditingArmed) setLastDraftEditTime();
    }

    function computeDraftState() {
        if (_draftStateCache) return _draftStateCache;
        const editorSerialized = serializeData(editorData);
        const siteSerialized = serializeData(siteData);
        const savedSerialized = serializeData(savedSiteData);
        _draftStateCache = {
            hasPreviewDiff: editorSerialized !== siteSerialized,
            hasSavedDiff: hasStagedUploads()
                || editorSerialized !== savedSerialized
                || siteSerialized !== savedSerialized,
        };
        if (!_draftStateCacheRaf) {
            _draftStateCacheRaf = requestAnimationFrame(() => {
                _draftStateCache = null;
                _draftStateCacheRaf = 0;
            });
        }
        return _draftStateCache;
    }

    function hasUnappliedDraftChanges() {
        return computeDraftState().hasPreviewDiff;
    }

    function hasUnsavedDraftChanges() {
        return computeDraftState().hasSavedDiff;
    }

    function countEnabledSocials() {
        return Object.values(editorData.socials || {}).filter(Boolean).length;
    }

    function renderHomeDashboard(draftState) {
        if (homeProductsCountEl) homeProductsCountEl.textContent = String(editorData.products.length);
        if (homeFeaturedCountEl) homeFeaturedCountEl.textContent = String(editorData.products.filter((item) => item.featured).length);
        if (homeTeamCountEl) homeTeamCountEl.textContent = String(editorData.team.length);
        if (homeSocialCountEl) homeSocialCountEl.textContent = String(countEnabledSocials());
        if (homeUploadsCountEl) homeUploadsCountEl.textContent = String(pendingProductUploads.size);
        if (!homeDraftSummaryEl) return;

        const { hasPreviewDiff, hasSavedDiff } = draftState || computeDraftState();
        const uploadCount = pendingProductUploads.size;

        const rows = [
            {
                dotClass: hasPreviewDiff ? 'is-warn' : 'is-ok',
                label: hasPreviewDiff ? msg('dashPreviewBehind') : msg('dashPreviewSynced'),
                tagClass: hasPreviewDiff ? 'is-warn' : 'is-success',
                tag: hasPreviewDiff ? 'APPLY' : 'OK',
            },
            {
                dotClass: hasSavedDiff ? 'is-warn' : 'is-ok',
                label: hasSavedDiff ? msg('dashLocalUnsaved') : msg('dashLocalFixed'),
                tagClass: hasSavedDiff ? 'is-warn' : 'is-success',
                tag: hasSavedDiff ? 'SAVE' : 'SYNC',
            },
            {
                dotClass: hasSavedDiff || uploadCount ? 'is-warn' : 'is-ok',
                label: (hasSavedDiff || uploadCount) ? msg('dashGithubPending') : msg('dashGithubNotRequired'),
                tagClass: hasSavedDiff || uploadCount ? 'is-warn' : 'is-muted',
                tag: hasSavedDiff || uploadCount ? 'PUSH' : 'IDLE',
            },
            {
                dotClass: uploadCount ? 'is-warn' : 'is-ok',
                label: msg('dashFilesQueued'),
                tagClass: uploadCount ? 'is-warn' : 'is-muted',
                tag: uploadCount ? msg('filesCount', uploadCount) : '0',
            },
        ];

        homeDraftSummaryEl.innerHTML = rows.map((row) => `
            <div class="dash-status-row">
                <span class="dash-status-dot ${row.dotClass}"></span>
                <span class="dash-status-label">${escapeHtml(row.label)}</span>
                <span class="dash-status-tag ${row.tagClass}">${escapeHtml(row.tag)}</span>
            </div>
        `).join('');

        renderContentOverview();
    }

    const SITE_LOCALES = Object.freeze(['en', 'ru', 'ua']);
    const SITE_ROUTES = Object.freeze(['/', '/donate/', '/products/', '/products/strange-visuals/']);
    const VISIT_COUNTER_NAMESPACE = 'aleph-icu';
    const VISIT_COUNTER_HOSTS = Object.freeze([
        'https://abacus.jasoncameron.dev',
    ]);
    const VISIT_DAILY_KEY = 'aleph_visits_daily_v1';
    const VISIT_CACHE_KEY = 'aleph_admin_visits_cache_v1';
    const VISIT_CACHE_TTL = 60 * 1000;
    const DRAFT_LAST_EDIT_KEY = 'aleph_admin_draft_last_edit_v1';
    let analyticsVisitsInflight = null;

    function formatRelativeTime(timestamp, { withSuffix = true } = {}) {
        if (!Number.isFinite(timestamp)) return '—';
        const diffSeconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000));
        if (diffSeconds < 5) return msg('envJustNow');
        let value;
        if (diffSeconds < 60) value = msg('envSecondsShort', diffSeconds);
        else {
            const diffMinutes = Math.round(diffSeconds / 60);
            if (diffMinutes < 60) value = msg('envMinutesShort', diffMinutes);
            else {
                const diffHours = Math.round(diffMinutes / 60);
                if (diffHours < 48) value = msg('envHoursShort', diffHours);
                else {
                    const diffDays = Math.round(diffHours / 24);
                    value = msg('envDaysShort', diffDays);
                }
            }
        }
        return withSuffix ? msg('analyticsLastDraftAgo', value) : value;
    }

    function formatExactTime(timestamp) {
        if (!Number.isFinite(timestamp)) return '—';
        try {
            const localeTag = normalizedLocale === 'ua' ? 'uk' : normalizedLocale;
            return new Date(timestamp).toLocaleString(localeTag, {
                year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
            });
        } catch {
            return new Date(timestamp).toISOString();
        }
    }

    function setAnalyticsValue(el, value) {
        if (!el) return;
        el.textContent = value === null || value === undefined ? '—' : String(value);
    }

    function formatNumberCompact(n) {
        if (!Number.isFinite(n)) return '—';
        if (n < 1000) return String(n);
        try {
            const localeTag = normalizedLocale === 'ua' ? 'uk' : normalizedLocale;
            return new Intl.NumberFormat(localeTag, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
        } catch {
            return String(n);
        }
    }

    function setAnalyticsHint(text) {
        if (analyticsVisitsHintEl) analyticsVisitsHintEl.textContent = text;
    }

    function setAnalyticsUpdated(timestamp) {
        if (!analyticsUpdatedEl) return;
        if (!Number.isFinite(timestamp)) {
            analyticsUpdatedEl.hidden = true;
            return;
        }
        analyticsUpdatedEl.hidden = false;
        analyticsUpdatedEl.textContent = msg('analyticsUpdated', formatExactTime(timestamp));
    }

    async function fetchJson(url, options) {
        const response = await fetch(url, options);
        if (!response.ok) {
            const error = new Error(`HTTP ${response.status}`);
            error.status = response.status;
            throw error;
        }
        return response.json();
    }

    function pad2(n) { return n < 10 ? `0${n}` : String(n); }

    function isoDayKey(date = new Date()) {
        return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
    }

    function readVisitDaily() {
        try {
            const raw = storageGet(VISIT_DAILY_KEY);
            if (!raw) return {};
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
            return {};
        }
    }

    function sumLastNDays(daily, days) {
        const ordered = Object.keys(daily).sort();
        const window = ordered.slice(-days);
        return window.reduce((acc, k) => {
            const v = Number(daily[k]);
            return Number.isFinite(v) ? acc + v : acc;
        }, 0);
    }

    function renderVisitMetrics({ today, yesterday, week, total } = {}) {
        setAnalyticsValue(analyticsVisitsTodayEl, Number.isFinite(today) ? formatNumberCompact(today) : '—');
        setAnalyticsValue(analyticsVisitsYesterdayEl, Number.isFinite(yesterday) ? formatNumberCompact(yesterday) : '—');
        setAnalyticsValue(analyticsVisitsWeekEl, Number.isFinite(week) ? formatNumberCompact(week) : '—');
        setAnalyticsValue(analyticsVisitsTotalEl, Number.isFinite(total) ? formatNumberCompact(total) : '—');
    }

    function computeVisitStats(total) {
        const daily = readVisitDaily();
        const todayKey = isoDayKey();
        const yDate = new Date();
        yDate.setUTCDate(yDate.getUTCDate() - 1);
        const yKey = isoDayKey(yDate);
        return {
            today: Number.isFinite(daily[todayKey]) ? Number(daily[todayKey]) : 0,
            yesterday: Number.isFinite(daily[yKey]) ? Number(daily[yKey]) : 0,
            week: sumLastNDays(daily, 7),
            total: Number.isFinite(total) ? total : NaN,
        };
    }

    async function fetchVisitMetrics({ force = false } = {}) {
        if (analyticsVisitsInflight) return analyticsVisitsInflight;
        if (!force) {
            try {
                const cached = JSON.parse(storageGet(VISIT_CACHE_KEY) || 'null');
                if (cached && cached.fetchedAt && (Date.now() - cached.fetchedAt) < VISIT_CACHE_TTL) {
                    renderVisitMetrics(cached.stats);
                    setAnalyticsHint(msg('analyticsVisitsHint'));
                    setAnalyticsUpdated(cached.fetchedAt);
                    return cached.stats;
                }
            } catch { /* ignore */ }
        }

        if (!navigator.onLine) {
            const stats = computeVisitStats(NaN);
            renderVisitMetrics(stats);
            setAnalyticsHint(msg('analyticsVisitsOffline'));
            return stats;
        }

        setAnalyticsHint(msg('analyticsVisitsLoading'));
        analyticsVisitsInflight = (async () => {
            let total = NaN;
            for (const host of VISIT_COUNTER_HOSTS) {
                try {
                    const url = `${host}/get/${encodeURIComponent(VISIT_COUNTER_NAMESPACE)}/site`;
                    const response = await fetch(url, { method: 'GET', mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
                    if (response.status === 404) { total = 0; break; }
                    if (!response.ok) continue;
                    const data = await response.json();
                    const value = Number(data?.value);
                    if (Number.isFinite(value)) {
                        total = value;
                        break;
                    }
                } catch { /* try next provider */ }
            }
            const stats = computeVisitStats(total);
            renderVisitMetrics(stats);
            if (Number.isFinite(total)) {
                setAnalyticsHint(msg('analyticsVisitsHint'));
                try { storageSet(VISIT_CACHE_KEY, JSON.stringify({ stats, fetchedAt: Date.now() })); } catch { /* quota */ }
            } else {
                setAnalyticsHint(msg('analyticsVisitsFailed'));
            }
            return stats;
        })().finally(() => { analyticsVisitsInflight = null; });
        return analyticsVisitsInflight;
    }

    function getActiveProductsCount() {
        const products = Array.isArray(editorData?.products) ? editorData.products : [];
        return products.filter((p) => {
            /* Lifecycle is stored in `status` (with `tag` as the legacy field) —
             * there is no `lifecycle` property on normalized products. */
            const lc = String(p?.status || p?.tag || 'active').toLowerCase();
            return lc !== 'frozen' && lc !== 'abandoned';
        }).length;
    }

    function getLastDraftEditTime() {
        try {
            const raw = storageGet(DRAFT_LAST_EDIT_KEY);
            const value = Number(raw);
            return Number.isFinite(value) && value > 0 ? value : NaN;
        } catch {
            return NaN;
        }
    }

    function setLastDraftEditTime(ts = Date.now()) {
        try { storageSet(DRAFT_LAST_EDIT_KEY, String(ts)); } catch { /* ignore */ }
    }

    function renderContentOverview() {
        const localesCount = SITE_LOCALES.length;
        const routesCount = SITE_ROUTES.length * SITE_LOCALES.length;
        const activeProducts = getActiveProductsCount();
        const queued = pendingProductUploads.size;
        setAnalyticsValue(analyticsLocalesEl, formatNumberCompact(localesCount));
        setAnalyticsValue(analyticsRoutesEl, formatNumberCompact(routesCount));
        setAnalyticsValue(analyticsActiveProductsEl, formatNumberCompact(activeProducts));
        setAnalyticsValue(analyticsPendingUploadsEl, formatNumberCompact(queued));
        if (analyticsLocalesListEl) {
            analyticsLocalesListEl.textContent = SITE_LOCALES.map((l) => l.toUpperCase()).join(', ');
        }
        if (analyticsRoutesListEl) {
            analyticsRoutesListEl.textContent = SITE_ROUTES.join(' · ');
        }
        if (analyticsLastDraftEl) {
            const lastEdit = getLastDraftEditTime();
            if (Number.isFinite(lastEdit)) {
                analyticsLastDraftEl.textContent = formatRelativeTime(lastEdit);
                analyticsLastDraftEl.title = formatExactTime(lastEdit);
            } else {
                analyticsLastDraftEl.textContent = msg('analyticsLastDraftNone');
                analyticsLastDraftEl.removeAttribute('title');
            }
        }
    }

    async function refreshAnalytics({ trigger = 'manual' } = {}) {
        if (refreshAnalyticsBtnEl) {
            refreshAnalyticsBtnEl.disabled = true;
            refreshAnalyticsBtnEl.classList.add('is-loading');
        }
        try {
            renderContentOverview();
            await fetchVisitMetrics({ force: trigger === 'manual' });
            setAnalyticsUpdated(Date.now());
            if (trigger === 'manual') emitToast(msg('analyticsRefreshed'));
        } catch {
            setAnalyticsHint(msg('analyticsVisitsFailed'));
        } finally {
            if (refreshAnalyticsBtnEl) {
                refreshAnalyticsBtnEl.disabled = false;
                refreshAnalyticsBtnEl.classList.remove('is-loading');
            }
        }
    }

    function syncDraftControls() {
        invalidateDraftState();
        const draftState = computeDraftState();
        const { hasPreviewDiff, hasSavedDiff } = draftState;
        const hasUploads = hasStagedUploads();

        if (draftStateChipEl) {
            let stateClass = 'is-clean';
            let stateLabel = msg('draftClean');

            if (hasPreviewDiff) {
                stateClass = 'is-dirty';
                stateLabel = msg('draftDirty');
            } else if (hasSavedDiff || hasUploads) {
                stateClass = 'is-ready';
                stateLabel = hasUploads ? msg('draftReadyPublish') : msg('draftReadySave');
            }

            draftStateChipEl.className = `dash-draft-chip ${stateClass}`;
            if (draftStateTextEl) {
                draftStateTextEl.textContent = stateLabel;
            } else {
                draftStateChipEl.textContent = stateLabel;
            }
        }

        if (applyDraftBtnEl) applyDraftBtnEl.disabled = !hasPreviewDiff;
        if (discardDraftBtnEl) discardDraftBtnEl.disabled = !hasSavedDiff;
        if (homeApplyDraftBtnEl) homeApplyDraftBtnEl.disabled = !hasPreviewDiff;
        if (homeDiscardDraftBtnEl) homeDiscardDraftBtnEl.disabled = !hasSavedDiff;
        renderHomeDashboard(draftState);
    }

    function loadLocalData() {
        try {
            const raw = storageGet(LOCAL_DATA_KEY);
            if (!raw) return null;
            return normalizeData(JSON.parse(raw));
        } catch {
            return null;
        }
    }

    /**
     * Merge any products present in DEFAULT_SITE_DATA but missing from the
     * locally-stored snapshot. This ensures newly added products appear in
     * the admin panel even when the user already has a saved payload in
     * localStorage from an older session.
     */
    function mergeDefaultProducts(localData) {
        if (!localData) return localData;
        try {
            const defaults = normalizeData(DEFAULT_SITE_DATA);
            const localIds = new Set((localData.products || []).map((p) => p.id));
            const missing = (defaults.products || []).filter((p) => !localIds.has(p.id));
            if (!missing.length) return localData;
            return {
                ...localData,
                products: [...(localData.products || []), ...missing],
            };
        } catch {
            return localData;
        }
    }

    /**
     * Resolve the freshest baseline for the editor:
     *  1. fetch the currently *published* data from the repository,
     *  2. fall back to the local snapshot, then to the bundled defaults.
     *
     * Remote data wins whenever the local snapshot is absent or carries no
     * local edits (i.e. it matches either the remote payload or the bundled
     * defaults). A diverged local snapshot is kept — it is an applied local
     * draft the user has not published yet.
     */
    async function resolveInitialData() {
        const localData = loadLocalData();
        const remoteRaw = navigator.onLine ? await fetchPublishedSiteData() : null;
        const remoteData = remoteRaw ? normalizeData(remoteRaw) : null;

        if (!remoteData) return { data: localData, persist: false };
        if (!localData) return { data: remoteData, persist: true };

        const localSerialized = serializeData(localData);
        if (localSerialized === serializeData(remoteData)) {
            return { data: remoteData, persist: false };
        }
        if (localSerialized === serializeData(DEFAULT_SITE_DATA)) {
            /* Local snapshot is just the stale bundled defaults — sync up. */
            return { data: remoteData, persist: true };
        }

        /* Local edits diverge from the published payload — keep them. */
        return { data: localData, persist: false };
    }

    async function initializeData() {
        const { data, persist } = await resolveInitialData();
        const merged = mergeDefaultProducts(data);
        const initialized = normalizeData(merged || DEFAULT_SITE_DATA);

        const productsChanged = merged && data && merged.products.length !== (data.products || []).length;
        if (persist || productsChanged) {
            if (!saveToLocalStorage(initialized)) {
                console.warn('Failed to persist merged data to localStorage');
            }
        }

        applyDataToState(initialized);
        _draftEditingArmed = true;
    }

    function saveToLocalStorage(data) {
        try {
            const normalized = normalizeData(data);
            const stored = storageSet(LOCAL_DATA_KEY, JSON.stringify(normalized));
            return Boolean(stored);
        } catch {
            return false;
        }
    }

    function applyDataToState(data) {
        const normalized = normalizeData(data);
        savedSiteData = deepClone(normalized);
        siteData = deepClone(normalized);
        editorData = deepClone(normalized);
        renderSite(siteData);
        syncDraftControls();
    }

    function applyEditorDataToPreview() {
        const normalized = normalizeData(editorData);
        siteData = deepClone(normalized);
        renderSite(siteData);
        syncDraftControls();
        return normalized;
    }

    function getPendingProductUpload(productId) {
        return pendingProductUploads.get(String(productId || '')) || null;
    }

    function getPendingUploadHref(upload) {
        return upload ? `./${upload.relativePath}` : '';
    }

    function isProductUsingPendingUpload(product, upload) {
        return Boolean(upload && String(product?.downloadUrl || '').trim() === getPendingUploadHref(upload));
    }

    function stripPendingUploadLinks(data) {
        const normalized = normalizeData(data);
        normalized.products = normalized.products.map((product) => {
            const upload = getPendingProductUpload(product.id);
            const next = isProductUsingPendingUpload(product, upload)
                ? { ...product, downloadUrl: upload.previousDownloadUrl || '' }
                : product;
            const pendingHref = upload ? getPendingUploadHref(upload) : '';
            if (Array.isArray(next.media) && next.media.length) {
                const mediaPrefix = `${product.id}::media::`;
                next.media = next.media.map((item) => {
                    if (!item || typeof item !== 'object') return item;
                    const key = item.uploadKey || '';
                    if (typeof key === 'string' && key.startsWith(mediaPrefix) && pendingProductUploads.has(key)) {
                        return { ...item, url: item.previousUrl || '' };
                    }
                    if (item.url && item.url === pendingHref) {
                        return { ...item, url: '' };
                    }
                    return item;
                });
            }
            return next;
        });
        return normalized;
    }

    function renderProductUploadMeta() {
        if (!editorFieldDownloadFileMetaEl) return;

        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) {
            editorFieldDownloadFileMetaEl.textContent = msg('fileNoProduct');
            if (clearDownloadFileBtnEl) clearDownloadFileBtnEl.hidden = true;
            if (editorFieldDownloadFileEl) editorFieldDownloadFileEl.value = '';
            return;
        }

        const product = editorData.products[editorSelectedIndex];
        const upload = getPendingProductUpload(product.id);
        if (!upload) {
            editorFieldDownloadFileMetaEl.textContent = msg('fileNone');
            if (clearDownloadFileBtnEl) clearDownloadFileBtnEl.hidden = true;
            if (editorFieldDownloadFileEl) editorFieldDownloadFileEl.value = '';
            return;
        }

        editorFieldDownloadFileMetaEl.textContent = `${msg('prepared')}: ${upload.originalName} (${formatBytes(upload.file.size)}) -> ./${upload.relativePath}`;
        if (clearDownloadFileBtnEl) clearDownloadFileBtnEl.hidden = false;
    }

    function syncPendingUploadForProduct(previousProduct, nextProduct, currentDownloadValue) {
        const upload = getPendingProductUpload(previousProduct.id);
        if (!upload) return nextProduct;

        if (upload.isManualPath) {
            pendingProductUploads.delete(previousProduct.id);
            pendingProductUploads.set(nextProduct.id, { ...upload });
            return nextProduct;
        }

        const nextRelativePath = buildProductUploadRelativePath(nextProduct, upload.originalName);
        const previousAutoUrl = getPendingUploadHref(upload);
        const shouldRewriteDownload = currentDownloadValue === previousAutoUrl || previousProduct.downloadUrl === previousAutoUrl;
        const nextUpload = { ...upload, relativePath: nextRelativePath };

        pendingProductUploads.delete(previousProduct.id);
        pendingProductUploads.set(nextProduct.id, nextUpload);

        if (shouldRewriteDownload && editorFieldDownloadEl) {
            nextProduct.downloadUrl = getPendingUploadHref(nextUpload);
            editorFieldDownloadEl.value = nextProduct.downloadUrl;
        }

        return nextProduct;
    }

    function clearStagedProductDownloadFile({ preserveUrl = false } = {}) {
        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) {
            renderProductUploadMeta();
            return;
        }

        const product = editorData.products[editorSelectedIndex];
        const upload = getPendingProductUpload(product.id);
        if (!upload) {
            renderProductUploadMeta();
            syncDraftControls();
            return;
        }

        pendingProductUploads.delete(product.id);
        if (!preserveUrl) {
            const expectedUrl = getPendingUploadHref(upload);
            if (editorFieldDownloadEl && editorFieldDownloadEl.value.trim() === expectedUrl) {
                editorFieldDownloadEl.value = upload.previousDownloadUrl || '';
            }
            syncSelectedProductFromForm();
        } else if (editorFieldDownloadFileEl) {
            editorFieldDownloadFileEl.value = '';
        }

        renderProductUploadMeta();
        renderEditorGrid();
        syncDraftControls();
    }

    async function convertImageToWebP(file) {
        // Check if the file is an image that should be converted
        const isImage = /\.(jpg|jpeg|png)$/i.test(file.name);
        if (!isImage) {
            return file; // Return original file if not an image
        }

        try {
            // Create image element
            const img = new Image();
            const bitmap = await createImageBitmap(file);
            
            // Create canvas
            const canvas = document.createElement('canvas');
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            
            // Draw image on canvas
            const ctx = canvas.getContext('2d');
            ctx.drawImage(bitmap, 0, 0);
            
            // Convert to WebP blob with 90% quality
            const webpBlob = await new Promise((resolve) => {
                canvas.toBlob(resolve, 'image/webp', 0.9);
            });
            
            if (!webpBlob) {
                return file; // Return original if conversion failed
            }
            
            // Create new File object with .webp extension
            const webpFileName = file.name.replace(/\.(jpg|jpeg|png)$/i, '.webp');
            const webpFile = new File([webpBlob], webpFileName, { type: 'image/webp' });
            
            return webpFile;
        } catch (error) {
            console.warn('WebP conversion failed, using original file:', error);
            return file; // Return original file if conversion fails
        }
    }

    async function stageProductDownloadFile(file) {
        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) {
            emitToast(msg('promptSelectFirst'), 'error');
            if (editorFieldDownloadFileEl) editorFieldDownloadFileEl.value = '';
            return;
        }

        if (!file) {
            clearStagedProductDownloadFile();
            return;
        }

        if (file.size > GITHUB_CONTENTS_MAX_FILE_BYTES) {
            emitToast(msg('toastFileTooLarge'), 'error');
            if (editorFieldDownloadFileEl) editorFieldDownloadFileEl.value = '';
            return;
        }

        // Convert image to WebP if it's JPG/JPEG/PNG
        const processedFile = await convertImageToWebP(file);

        syncSelectedProductFromForm();
        const product = editorData.products[editorSelectedIndex];
        const currentDownloadUrl = String(product.downloadUrl || '').trim();
        const isLocalPath = currentDownloadUrl.startsWith('./') &&
            !currentDownloadUrl.includes('://') &&
            !currentDownloadUrl.includes('/../') &&
            !currentDownloadUrl.startsWith('./..');
        const isManualPath = isLocalPath;
        const relativePath = isManualPath
            ? currentDownloadUrl.slice(2)
            : buildProductUploadRelativePath(product, processedFile.name);
        const existingUpload = getPendingProductUpload(product.id);
        const previousDownloadUrl = existingUpload?.previousDownloadUrl ?? String(product.downloadUrl || '').trim();
        pendingProductUploads.set(product.id, { file: processedFile, originalName: processedFile.name, relativePath, isManualPath, previousDownloadUrl });
        if (editorFieldDownloadEl) editorFieldDownloadEl.value = `./${relativePath}`;
        syncSelectedProductFromForm();
        renderProductUploadMeta();
        renderEditorGrid();
        syncDraftControls();
        emitToast(msg('toastFileQueued'), 'success');
    }

    function getProductInitials(name) {
        return String(name || '')
            .split(/\s+/)
            .filter(Boolean)
            .map((part) => part[0])
            .join('')
            .toUpperCase()
            .slice(0, 2) || 'PR';
    }

    function getEditorCardSummary(product) {
        const source = String(product.summary || product.note || '').replace(/\s+/g, ' ').trim();
        if (!source) return msg('noDescription');
        return source.length > 120 ? `${source.slice(0, 117).trimEnd()}...` : source;
    }

    function getEditorEntries(query = editorSearchQuery) {
        const normalizedQuery = String(query || '').trim().toLowerCase();
        return editorData.products
            .map((product, index) => ({ product, index }))
            .sort((a, b) => {
                const bySort = toNumber(a.product.sortOrder, a.index + 1) - toNumber(b.product.sortOrder, b.index + 1);
                if (bySort !== 0) return bySort;
                return a.product.title.localeCompare(
                    b.product.title,
                    normalizedLocale === 'ua' ? 'uk' : normalizedLocale,
                );
            })
            .filter(({ product }) => {
                if (!normalizedQuery) return true;
                return [product.title, product.id, product.tag, product.status, product.summary, product.note]
                    .some((value) => String(value || '').toLowerCase().includes(normalizedQuery));
            });
    }

    function renderEditorStageBadge(flag) {
        const meta = getFlagMeta(flag);
        if (!meta) return `<span class="dash-badge">${msg('draft')}</span>`;
        return `<span class="dash-badge ${flag}">${meta.label}</span>`;
    }

    function clearEditorForm() {
        if (editorFieldNameEl) editorFieldNameEl.value = '';
        if (editorFieldSlugEl) editorFieldSlugEl.value = '';
        if (editorFieldTagEl) editorFieldTagEl.value = '';
        if (editorFieldVersionEl) editorFieldVersionEl.value = '';
        if (editorFieldOrderEl) editorFieldOrderEl.value = '';
        if (editorFieldStageEl) editorFieldStageEl.value = '';
        if (editorFieldToneEl) editorFieldToneEl.value = 'red';
        if (editorFieldStatusEl) editorFieldStatusEl.value = '';
        if (editorFieldDescEl) editorFieldDescEl.value = '';
        if (editorFieldInstructionsEl) editorFieldInstructionsEl.value = '';
        if (editorFieldNoteEl) editorFieldNoteEl.value = '';
        if (editorFieldShowcaseEl) editorFieldShowcaseEl.checked = false;
        if (editorFieldShowcaseOrderEl) editorFieldShowcaseOrderEl.value = '';
        if (editorFieldDownloadEl) editorFieldDownloadEl.value = '';
        if (editorFieldSourceEl) editorFieldSourceEl.value = '';
        if (editorFieldAutoRouteRedirectEl) editorFieldAutoRouteRedirectEl.checked = false;
        if (editorFieldDownloadFileEl) editorFieldDownloadFileEl.value = '';
        if (routeModuleCategoryEl) routeModuleCategoryEl.value = 'player';
        renderRouteModuleEditor();
        renderProductUploadMeta();
        renderMediaGallery();
        renderMediaVideo();
    }

    function syncProductEditorState() {
        const hasSelectedProduct = editorSelectedIndex >= 0 && Boolean(editorData.products[editorSelectedIndex]);
        if (editorPanelEl) editorPanelEl.classList.toggle('open', hasSelectedProduct);
        if (editorPanelEl) editorPanelEl.setAttribute('aria-hidden', hasSelectedProduct ? 'false' : 'true');
        if (editorEmptyStateEl) {
            editorEmptyStateEl.hidden = hasSelectedProduct;
            editorEmptyStateEl.setAttribute('aria-hidden', hasSelectedProduct ? 'true' : 'false');
        }
    }

    function getRouteModuleLabel(key) {
        if (['visual', 'particles', 'client'].includes(key)) {
            return msg(`fieldRouteCategory${key[0].toUpperCase()}${key.slice(1)}`);
        }
        const labels = ROUTE_MODULE_LABELS[normalizedLocale] || ROUTE_MODULE_LABELS.ru;
        return labels[key] || key;
    }

    function getSelectedRouteModuleKey() {
        const raw = String(routeModuleCategoryEl?.value || 'player');
        return ROUTE_MODULE_KEYS.includes(/** @type {any} */ (raw)) ? raw : 'player';
    }

    function ensureSelectedProductRouteModules() {
        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) return null;
        const product = editorData.products[editorSelectedIndex];
        product.routeModules = normalizeRouteModules(product.routeModules);
        return product.routeModules;
    }

    function renderRouteModuleEditor() {
        if (!routeModuleListEl) return;

        const routeModules = ensureSelectedProductRouteModules();
        if (!routeModules) {
            routeModuleListEl.innerHTML = `<div class="dash-route-empty">${escapeHtml(msg('selectRouteProduct'))}</div>`;
            return;
        }

        const activeKey = getSelectedRouteModuleKey();
        const items = routeModules[activeKey] || [];
        if (!items.length) {
            routeModuleListEl.innerHTML = `<div class="dash-route-empty">${escapeHtml(msg('noRouteModules'))}</div>`;
            return;
        }

        routeModuleListEl.innerHTML = items.map((item, index) => `
            <div class="dash-route-row" data-route-module-row="${index}">
                <div class="dash-route-names">
                    <input type="text" value="${escapeHtml(item.name)}" data-route-module-name="${index}" placeholder="${escapeHtml(msg('routeModuleNamePlaceholderRu'))}" aria-label="${escapeHtml(msg('ariaRouteModuleName', getRouteModuleLabel(activeKey), index + 1))}">
                    <input type="text" value="${escapeHtml(item.nameEn || '')}" data-route-module-name-en="${index}" placeholder="${escapeHtml(msg('routeModuleNamePlaceholderEn'))}" aria-label="${escapeHtml(msg('ariaRouteModuleNameEn', getRouteModuleLabel(activeKey), index + 1))}">
                </div>
                <label class="dash-route-toggle">
                    <input type="checkbox" data-route-module-enabled="${index}" aria-label="${escapeHtml(msg('ariaRouteModuleEnabled', getRouteModuleLabel(activeKey), index + 1))}" ${item.enabled ? 'checked' : ''}>
                    <span>${escapeHtml(msg('enabled'))}</span>
                </label>
                <button type="button" class="dash-btn dash-sm dash-route-remove" data-route-module-remove="${index}" aria-label="${escapeHtml(msg('ariaRemoveRouteModule', getRouteModuleLabel(activeKey), index + 1))}">✕</button>
            </div>
        `).join('');
    }

    // ────────────────────────────────────────────────────────────────────────────────
    // Media Editor
    // ────────────────────────────────────────────────────────────────────────────────

    function getSelectedProductMedia() {
        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) return null;
        const product = editorData.products[editorSelectedIndex];
        if (!Array.isArray(product.media)) product.media = [];
        return product.media;
    }

    function extractYouTubeId(url) {
        if (!url) return null;
        const match = url.match(
            /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
        );
        return match ? match[1] : null;
    }

    function getYouTubeEmbedUrl(url) {
        const id = extractYouTubeId(url);
        return id ? `https://www.youtube-nocookie.com/embed/${id}` : '';
    }

    function isDirectVideoUrl(url) {
        if (!url) return false;
        return /\.(mp4|webm|ogg|ogv)(\?|$)/i.test(url);
    }

    /** Blob preview URLs for queued (not yet published) media uploads. */
    const mediaPreviewObjectUrls = new Map();

    function releaseMediaPreviewUrl(uploadKey) {
        const objectUrl = mediaPreviewObjectUrls.get(uploadKey);
        if (!objectUrl) return;
        URL.revokeObjectURL(objectUrl);
        mediaPreviewObjectUrls.delete(uploadKey);
    }

    function getPendingUploadPreviewUrl(uploadKey) {
        if (!uploadKey || !pendingProductUploads.has(uploadKey)) return '';
        const cached = mediaPreviewObjectUrls.get(uploadKey);
        if (cached) return cached;
        const pending = pendingProductUploads.get(uploadKey);
        if (!(pending?.file instanceof Blob)) return '';
        const objectUrl = URL.createObjectURL(pending.file);
        mediaPreviewObjectUrls.set(uploadKey, objectUrl);
        return objectUrl;
    }

    /**
     * Resolve a media item's preview source for the admin route.
     * Priority:
     *  1. inline dataUrl (fresh image uploads);
     *  2. blob URL from the pending upload queue (fresh video uploads —
     *     their `./assets/media/...` path does not exist until published);
     *  3. the stored site-root-relative URL, resolved against the site
     *     base — the admin lives under `/admin/`, so using the raw
     *     `./assets/...` value verbatim points at `/admin/assets/...`
     *     and renders broken previews.
     * @param {{ dataUrl?: string, url?: string, uploadKey?: string }} item
     * @returns {string}
     */
    function resolveMediaPreviewSrc(item) {
        if (item?.dataUrl) return item.dataUrl;
        const pendingPreview = getPendingUploadPreviewUrl(item?.uploadKey);
        if (pendingPreview) return pendingPreview;
        return resolvePreviewImageUrl(item?.url || '');
    }

    function renderMediaGallery() {
        if (!mediaGalleryListEl) return;

        const media = getSelectedProductMedia();
        if (!media) {
            mediaGalleryListEl.innerHTML = '';
            return;
        }

        if (!media.length) {
            mediaGalleryListEl.innerHTML = `<p class="dash-media-empty">${escapeHtml(msg('mediaNoImages'))}</p>`;
            return;
        }

        const galleryHtml = media.map((item, index) => {
            const handleClass = 'dash-media-handle';
            if (item.type === 'image') {
                const src = resolveMediaPreviewSrc(item);
                return `
                    <div class="dash-media-item" data-media-index="${index}" draggable="true">
                        <div class="dash-media-thumb">
                            <img src="${escapeHtml(src)}" alt="${escapeHtml(item.alt || '')}" loading="lazy" decoding="async">
                        </div>
                        <div class="dash-media-actions">
                            <button type="button" class="dash-media-edit-alt" data-media-edit-alt="${index}" aria-label="Редактировать alt текст">
                                <span class="material-icons">edit</span>
                            </button>
                            <button type="button" class="dash-media-delete" data-media-delete="${index}" aria-label="Удалить">
                                <span class="material-icons">delete</span>
                            </button>
                        </div>
                        <div class="${handleClass}">
                            <span class="material-icons">drag_indicator</span>
                        </div>
                    </div>
                `;
            } else {
                const ytId = extractYouTubeId(item.url);
                const videoSrc = ytId ? '' : resolveMediaPreviewSrc(item);
                /* Grid previews are intentionally inert (no controls + CSS
                 * pointer-events:none): an interactive iframe/video swallows
                 * mousedown and the parent card never receives dragstart.
                 * Playback lives in the dedicated video list below. */
                const previewHtml = ytId ?
                    `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}" frameborder="0" tabindex="-1" aria-hidden="true"></iframe>` :
                    `<video src="${escapeHtml(videoSrc)}" preload="metadata" muted playsinline></video>`;
                return `
                    <div class="dash-media-item" data-media-index="${index}" draggable="true">
                        <div class="dash-media-thumb">
                            ${previewHtml}
                        </div>
                        <div class="dash-media-actions">
                            <button type="button" class="dash-media-delete" data-media-delete="${index}" aria-label="Удалить">
                                <span class="material-icons">delete</span>
                            </button>
                        </div>
                        <div class="${handleClass}">
                            <span class="material-icons">drag_indicator</span>
                        </div>
                    </div>
                `;
            }
        }).join('');

        mediaGalleryListEl.innerHTML = galleryHtml;
    }

    function renderVideoElement(url) {
        const ytId = extractYouTubeId(url);
        if (ytId) {
            return `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
        }
        return `<video src="${escapeHtml(url)}" controls preload="metadata" playsinline></video>`;
    }

    function renderMediaVideo() {
        if (!mediaVideoListEl) return;
        const media = getSelectedProductMedia();
        if (!media) {
            mediaVideoListEl.innerHTML = `<p class="dash-help">${escapeHtml(msg('selectProduct'))}</p>`;
            return;
        }

        /* Keep the *real* media[] index on every row — the list is filtered
         * to videos only, so a positional index would delete wrong items. */
        const videos = media
            .map((item, mediaIndex) => ({ item, mediaIndex }))
            .filter(({ item }) => item.type === 'video');
        if (!videos.length) {
            mediaVideoListEl.innerHTML = `<p class="dash-help">${escapeHtml(msg('mediaNoVideos'))}</p>`;
            return;
        }

        mediaVideoListEl.innerHTML = videos.map(({ item, mediaIndex }) => {
            /* YouTube links must stay verbatim for embed-id extraction;
             * everything else resolves against the site root so previews
             * work from the /admin/ route. */
            const src = extractYouTubeId(item.url) ? item.url : resolveMediaPreviewSrc(item);
            return `
                <div class="dash-media-video-item" data-video-index="${mediaIndex}">
                    <div class="dash-media-video-wrapper">
                        ${renderVideoElement(src)}
                    </div>
                    <div class="dash-media-video-actions">
                        <button type="button" class="dash-btn dash-sm dash-danger" data-video-delete="${mediaIndex}">
                            <span class="material-icons">delete</span>
                            <span data-admin-i18n="editorDeleteBtn">${escapeHtml(msg('editorDeleteBtn'))}</span>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function setupMediaDragDrop() {
        if (!mediaGalleryListEl) return;
        let draggedIndex = -1;

        mediaGalleryListEl.addEventListener('dragstart', (e) => {
            const item = e.target.closest('[data-media-index]');
            if (!item) return;
            draggedIndex = Number(item.dataset.mediaIndex);
            item.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
        });

        mediaGalleryListEl.addEventListener('dragend', (e) => {
            const item = e.target.closest('[data-media-index]');
            if (item) item.classList.remove('dragging');
            mediaGalleryListEl.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
            draggedIndex = -1;
        });

        mediaGalleryListEl.addEventListener('dragover', (e) => {
            e.preventDefault();
            const item = e.target.closest('[data-media-index]');
            if (!item) return;
            e.dataTransfer.dropEffect = 'move';
            mediaGalleryListEl.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
            item.classList.add('drag-over');
        });

        mediaGalleryListEl.addEventListener('dragleave', (e) => {
            const item = e.target.closest('[data-media-index]');
            if (item && !item.contains(e.relatedTarget)) {
                item.classList.remove('drag-over');
            }
        });

        mediaGalleryListEl.addEventListener('drop', (e) => {
            e.preventDefault();
            const targetItem = e.target.closest('[data-media-index]');
            if (!targetItem) return;
            const dropIndex = Number(targetItem.dataset.mediaIndex);
            if (draggedIndex === dropIndex || draggedIndex < 0) return;

            const media = getSelectedProductMedia();
            if (!media) return;

            const [moved] = media.splice(draggedIndex, 1);
            media.splice(dropIndex, 0, moved);
            syncDraftControls();
            /* Re-render both lists — video rows store absolute media[]
             * indexes that go stale after any reorder. */
            renderMediaGallery();
            renderMediaVideo();
        });
    }

    function setupMediaActionsDelegation() {
        /* Video rows live in their own list and carry the real media[] index. */
        mediaVideoListEl?.addEventListener('click', (e) => {
            const deleteBtn = e.target instanceof Element ? e.target.closest('[data-video-delete]') : null;
            if (!deleteBtn) return;
            e.preventDefault();
            deleteMediaVideo(Number(deleteBtn.getAttribute('data-video-delete')));
        });

        if (!mediaGalleryListEl) return;

        mediaGalleryListEl.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('[data-media-delete]');
            if (deleteBtn) {
                e.preventDefault();
                e.stopPropagation();
                const index = Number(deleteBtn.dataset.mediaDelete);
                const media = getSelectedProductMedia();
                if (!media || !media[index]) return;
                const item = media[index];
                if (item.type === 'image') {
                    deleteMediaImage(index);
                } else {
                    deleteMediaVideo(index);
                }
                return;
            }

            const editBtn = e.target.closest('[data-media-edit-alt]');
            if (editBtn) {
                e.preventDefault();
                e.stopPropagation();
                const index = Number(editBtn.dataset.mediaEditAlt);
                editMediaAlt(index);
            }
        });
    }

    async function addMediaImage(file) {
        const media = getSelectedProductMedia();
        if (!media) {
            emitToast(msg('promptSelectFirst'), 'error');
            return;
        }

        if (file.size > GITHUB_CONTENTS_MAX_FILE_BYTES) {
            emitToast(msg('toastFileTooLarge'), 'error');
            return;
        }

        const webpBlob = await convertImageToWebP(file);
        const webpFileName = file.name.replace(/\.(png|jpg|jpeg)$/i, '.webp');
        const safeFileName = sanitizeFileSegment(webpFileName, 'media-image');

        const product = editorData.products[editorSelectedIndex];
        const relativePath = `assets/media/${product.id}/${safeFileName}`;
        const uploadKey = `${product.id}::media::${relativePath}`;

        const dataUrl = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(webpBlob);
        });

        if (!dataUrl) {
            emitToast(msg('toastMediaReadFailed'), 'error');
            return;
        }

        media.push({
            type: 'image',
            url: `./${relativePath}`,
            dataUrl: dataUrl,
            fileName: webpFileName,
            alt: '',
            uploadKey: uploadKey
        });

        pendingProductUploads.set(uploadKey, {
            file: webpBlob,
            relativePath,
            originalName: webpFileName,
            isManualPath: false,
            previousDownloadUrl: '',
        });

        syncDraftControls();
        renderMediaGallery();
        emitToast(msg('toastFileQueued'), 'success');
    }

    async function addMediaVideo(file) {
        const media = getSelectedProductMedia();
        if (!media) {
            emitToast(msg('promptSelectFirst'), 'error');
            return;
        }

        if (file.size > GITHUB_CONTENTS_MAX_FILE_BYTES) {
            emitToast(msg('toastFileTooLarge'), 'error');
            return;
        }

        const product = editorData.products[editorSelectedIndex];
        const safeFileName = sanitizeFileSegment(file.name, 'media-video');
        const relativePath = `assets/media/${product.id}/${safeFileName}`;
        const uploadKey = `${product.id}::media::${relativePath}`;
        
        pendingProductUploads.set(uploadKey, {
            file,
            originalName: file.name,
            relativePath,
            isManualPath: false,
            previousDownloadUrl: ''
        });

        media.push({
            type: 'video',
            url: `./${relativePath}`,
            uploadKey
        });

        syncDraftControls();
        renderMediaVideo();
        renderMediaGallery();
        emitToast(msg('toastFileQueued'), 'success');
    }

    function addMediaVideoUrl(url) {
        const media = getSelectedProductMedia();
        if (!media) {
            emitToast(msg('promptSelectFirst'), 'error');
            return;
        }

        const trimmedUrl = url.trim();
        if (!trimmedUrl) {
            emitToast(msg('toastMediaUrlRequired'), 'error');
            return;
        }

        media.push({
            type: 'video',
            url: trimmedUrl,
            uploadKey: null
        });

        syncDraftControls();
        renderMediaVideo();
        renderMediaGallery();
        emitToast(msg('toastFileQueued'), 'success');

        if (mediaVideoUrlInputEl) mediaVideoUrlInputEl.value = '';
    }

    function deleteMediaImage(index) {
        const media = getSelectedProductMedia();
        if (!media || index < 0 || index >= media.length) return;
        const item = media[index];
        if (item && item.uploadKey) {
            pendingProductUploads.delete(item.uploadKey);
            releaseMediaPreviewUrl(item.uploadKey);
        }
        media.splice(index, 1);
        syncDraftControls();
        /* Both lists index into the same media[] array — re-render both so
         * stored indexes never go stale after a removal. */
        renderMediaGallery();
        renderMediaVideo();
        emitToast(msg('toastFileRemoved'), 'info');
    }

    function deleteMediaVideo(index) {
        const media = getSelectedProductMedia();
        if (!media || index < 0 || index >= media.length) return;
        const item = media[index];
        if (item && item.uploadKey) {
            pendingProductUploads.delete(item.uploadKey);
            releaseMediaPreviewUrl(item.uploadKey);
        }
        media.splice(index, 1);
        syncDraftControls();
        renderMediaVideo();
        renderMediaGallery();
        emitToast(msg('toastFileRemoved'), 'info');
    }

    function editMediaAlt(index) {
        const media = getSelectedProductMedia();
        if (!media || index < 0 || index >= media.length) return;
        const image = media[index];
        if (!image) return;
        const newAlt = window.prompt('Введите описание изображения (alt-текст):', image.alt || '');
        if (newAlt !== null) {
            image.alt = newAlt.trim();
            syncDraftControls();
            renderMediaGallery();
        }
    }

    // ────────────────────────────────────────────────────────────────────────────────

    function fillSocialInputs() {
        const socials = editorData.socials || normalizeSocials({});
        if (socialYoutubeEl) socialYoutubeEl.value = socials.youtube || '';
        if (socialDiscordEl) socialDiscordEl.value = socials.discord || '';
        if (socialTelegramEl) socialTelegramEl.value = socials.telegram || '';
        renderEditorSocialPreview();
    }

    function syncSocialsFromInputs() {
        editorData.socials = normalizeSocials({
            youtube: socialYoutubeEl?.value,
            discord: socialDiscordEl?.value,
            telegram: socialTelegramEl?.value,
        }, DEFAULT_SITE_DATA.socials);
        return editorData.socials;
    }

    function renderEditorSocialPreview() {
        if (!editorSocialPreviewEl) return;
        const socials = syncSocialsFromInputs();
        editorSocialPreviewEl.innerHTML = SOCIAL_PLATFORMS.map(({ key, label }) => {
            const href = socials[key] || '';
            const disabled = !href;
            const attrs = disabled
                ? 'aria-disabled="true" tabindex="-1"'
                : `href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer"`;
            return `<a class="social-link ${disabled ? 'is-disabled' : ''}" ${attrs} aria-label="${escapeHtml(label)}">${renderSocialIcon(key)}</a>`;
        }).join('');
        renderHomeDashboard();
    }

    function ensureSupportDraft() {
        if (!editorData.supportPage || typeof editorData.supportPage !== 'object') {
            editorData.supportPage = { minimumAmountUsd: 2, roleName: '@Premium', buttons: [], supporters: [] };
        }

        if (!Array.isArray(editorData.supportPage.buttons)) editorData.supportPage.buttons = [];
        if (!Array.isArray(editorData.supportPage.supporters)) editorData.supportPage.supporters = [];
        if (!editorData.supportPage.roleName) editorData.supportPage.roleName = '@Premium';
        if (!Number.isFinite(Number(editorData.supportPage.minimumAmountUsd))) editorData.supportPage.minimumAmountUsd = 2;

        return editorData.supportPage;
    }

    function formatSupportUsd(value) {
        const amount = Number(value) || 0;
        if (Number.isInteger(amount)) return `$${amount}`;
        return `$${amount.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}`;
    }

    function renderSupportSummary() {
        const supportPage = ensureSupportDraft();
        if (supportSummaryMinAmountEl) supportSummaryMinAmountEl.textContent = formatSupportUsd(supportPage.minimumAmountUsd ?? 0);
        if (supportSummaryRoleNameEl) supportSummaryRoleNameEl.textContent = supportPage.roleName || '@Premium';
        if (supportButtonsCountEl) supportButtonsCountEl.textContent = String(supportPage.buttons.length);
        if (supportSupportersCountEl) supportSupportersCountEl.textContent = String(supportPage.supporters.length);
    }

    function createEmptySupportButton() {
        const supportPage = ensureSupportDraft();
        const index = supportPage.buttons.length;
        return normalizeSupportButton({
            id: `support-${Date.now()}-${++_editorIdSeq}`,
            label: msg('supportLabel'),
            title: msg('methodN', index + 1),
            note: '',
            url: '',
            sortOrder: index + 1,
        }, index);
    }

    function createEmptySupporter() {
        const supportPage = ensureSupportDraft();
        const index = supportPage.supporters.length;
        return normalizeSupporter({
            id: `supporter-${Date.now()}-${++_editorIdSeq}`,
            name: msg('newSupporter'),
            avatarUrl: '',
            amountUsd: 0,
            sortOrder: index + 1,
        }, index);
    }

    function renderSupporterAvatar(supporter) {
        const initials = escapeHtml(getTeamInitials(supporter.name));
        const avatarSrc = resolvePreviewImageUrl(supporter.avatarUrl);
        if (avatarSrc) {
            return `<div class="dash-supporter-avatar" aria-hidden="true"><img src="${escapeHtml(avatarSrc)}" alt="" loading="lazy" decoding="async" width="28" height="28"></div>`;
        }
        return `<div class="dash-supporter-avatar" aria-hidden="true">${initials}</div>`;
    }

    function renderSupportButtonsEditor() {
        if (!supportButtonsListEl) return;
        const supportPage = ensureSupportDraft();
        renderSupportSummary();

        if (!supportPage.buttons.length) {
            supportButtonsListEl.innerHTML = `<div class="dash-support-empty">${msg('noSupportMethods')}</div>`;
            return;
        }

        supportButtonsListEl.innerHTML = supportPage.buttons.map((button, index) => `
            <article class="dash-inline-form" data-support-button-row="${index}">
                <div class="dash-inline-form-head">
                    <span class="dash-inline-pill">${escapeHtml(button.id)}</span>
                    <span class="dash-inline-form-title">${escapeHtml(button.label || button.title || msg('methodN', index + 1))}</span>
                    <button type="button" class="dash-btn-icon dash-support-remove" data-remove-support-button="${index}" aria-label="${msg('ariaRemoveSupportMethod')}">
                        <span class="material-icons">delete</span>
                    </button>
                </div>
                <div class="dash-inline-form-grid">
                    <div class="dash-field"><label>ID</label><input type="text" value="${escapeHtml(button.id)}" data-support-button-field="id" data-index="${index}"></div>
                    <div class="dash-field"><label>Label</label><input type="text" value="${escapeHtml(button.label)}" data-support-button-field="label" data-index="${index}"></div>
                    <div class="dash-field"><label>Title</label><input type="text" value="${escapeHtml(button.title)}" data-support-button-field="title" data-index="${index}"></div>
                    <div class="dash-field"><label>Note</label><input type="text" value="${escapeHtml(button.note)}" data-support-button-field="note" data-index="${index}"></div>
                    <div class="dash-field"><label>URL</label><input type="url" value="${escapeHtml(button.url)}" data-support-button-field="url" data-index="${index}" placeholder="https://..."></div>
                    <div class="dash-field"><label>${msg('labelSortOrder')}</label><input type="number" value="${escapeHtml(String(button.sortOrder))}" data-support-button-field="sortOrder" data-index="${index}"></div>
                </div>
            </article>
        `).join('');
    }

    function renderSupportersEditor() {
        if (!supportersAdminListEl) return;
        const supportPage = ensureSupportDraft();
        renderSupportSummary();

        if (!supportPage.supporters.length) {
            supportersAdminListEl.innerHTML = `<div class="dash-support-empty">${msg('noSupporters')}</div>`;
            return;
        }

        supportersAdminListEl.innerHTML = supportPage.supporters.map((supporter, index) => `
            <article class="dash-inline-form" data-supporter-row="${index}">
                <div class="dash-inline-form-head">
                    <div class="dash-supporter-preview">
                        ${renderSupporterAvatar(supporter)}
                        <span class="dash-supporter-name">${escapeHtml(supporter.name || msg('newSupporter'))}</span>
                        <span class="dash-supporter-amount">${escapeHtml(formatSupportUsd(supporter.amountUsd))}</span>
                    </div>
                    <button type="button" class="dash-btn-icon dash-support-remove" data-remove-supporter="${index}" aria-label="${msg('ariaRemoveSupporter')}">
                        <span class="material-icons">delete</span>
                    </button>
                </div>
                <div class="dash-inline-form-grid">
                    <div class="dash-field"><label>ID</label><input type="text" value="${escapeHtml(supporter.id)}" data-supporter-field="id" data-index="${index}"></div>
                    <div class="dash-field"><label>${msg('labelName')}</label><input type="text" value="${escapeHtml(supporter.name)}" data-supporter-field="name" data-index="${index}"></div>
                    <div class="dash-field"><label>Avatar URL</label><input type="url" value="${escapeHtml(supporter.avatarUrl)}" data-supporter-field="avatarUrl" data-index="${index}" placeholder="https://..."></div>
                    <div class="dash-field"><label>USD</label><input type="number" min="0" step="0.01" value="${escapeHtml(String(supporter.amountUsd))}" data-supporter-field="amountUsd" data-index="${index}"></div>
                    <div class="dash-field"><label>${msg('labelSortOrder')}</label><input type="number" value="${escapeHtml(String(supporter.sortOrder))}" data-supporter-field="sortOrder" data-index="${index}"></div>
                </div>
            </article>
        `).join('');
    }

    function syncSupportButtonRowPreview(index) {
        if (!supportButtonsListEl) return;
        const row = supportButtonsListEl.querySelector(`[data-support-button-row="${index}"]`);
        if (!(row instanceof HTMLElement)) return;

        const supportPage = ensureSupportDraft();
        const button = supportPage.buttons[index];
        if (!button) return;

        const pillEl = row.querySelector('.dash-inline-pill');
        const titleEl = row.querySelector('.dash-inline-form-title');
        if (pillEl instanceof HTMLElement) pillEl.textContent = button.id;
        if (titleEl instanceof HTMLElement) {
            titleEl.textContent = button.label || button.title || msg('methodN', index + 1);
        }
    }

    function syncSupporterRowPreview(index) {
        if (!supportersAdminListEl) return;
        const row = supportersAdminListEl.querySelector(`[data-supporter-row="${index}"]`);
        if (!(row instanceof HTMLElement)) return;

        const supportPage = ensureSupportDraft();
        const supporter = supportPage.supporters[index];
        if (!supporter) return;

        const avatarEl = row.querySelector('.dash-supporter-avatar');
        const nameEl = row.querySelector('.dash-supporter-name');
        const amountEl = row.querySelector('.dash-supporter-amount');

        if (avatarEl instanceof HTMLElement) {
            avatarEl.outerHTML = renderSupporterAvatar(supporter);
        }
        if (nameEl instanceof HTMLElement) {
            nameEl.textContent = supporter.name || msg('newSupporter');
        }
        if (amountEl instanceof HTMLElement) {
            amountEl.textContent = formatSupportUsd(supporter.amountUsd);
        }
    }

    function fillSupportForm() {
        const supportPage = ensureSupportDraft();
        if (supportMinAmountEl) supportMinAmountEl.value = String(supportPage.minimumAmountUsd ?? 2);
        if (supportRoleNameEl) supportRoleNameEl.value = supportPage.roleName || '@Premium';
        renderSupportSummary();
        renderSupportButtonsEditor();
        renderSupportersEditor();
    }

    function syncSupportMetaDraft() {
        const supportPage = ensureSupportDraft();
        const parsedAmount = Number(supportMinAmountEl?.value);
        supportPage.minimumAmountUsd = Number.isFinite(parsedAmount) ? Math.max(0, parsedAmount) : (supportPage.minimumAmountUsd || 0);
        supportPage.roleName = String(supportRoleNameEl?.value || '@Premium').trim() || '@Premium';
        renderSupportSummary();
        syncDraftControls();
    }

    function updateSupportButtonField(index, field, value) {
        const supportPage = ensureSupportDraft();
        const button = supportPage.buttons[index];
        if (!button) return;

        if (field === 'sortOrder') {
            button.sortOrder = toNumber(value, index + 1);
        } else {
            button[field] = String(value || '').trim();
        }

        syncSupportButtonRowPreview(index);
        syncDraftControls();
    }

    function updateSupporterField(index, field, value) {
        const supportPage = ensureSupportDraft();
        const supporter = supportPage.supporters[index];
        if (!supporter) return;

        if (field === 'amountUsd') {
            const parsedAmount = Number(value);
            supporter.amountUsd = Number.isFinite(parsedAmount) ? Math.max(0, parsedAmount) : (supporter.amountUsd || 0);
        } else if (field === 'sortOrder') {
            supporter.sortOrder = toNumber(value, index + 1);
        } else {
            supporter[field] = String(value || '').trim();
        }

        syncSupporterRowPreview(index);
        syncDraftControls();
    }

    function renderAdminView() {
        const viewCopy = copy[editorActiveView] || copy.home;
        editorAdminTitleEl.textContent = viewCopy.title;
        editorAdminSubtitleEl.textContent = viewCopy.subtitle;
        if (homeViewEl) homeViewEl.classList.toggle('active', editorActiveView === 'home');
        if (productsViewEl) productsViewEl.classList.toggle('active', editorActiveView === 'products');
        if (supportViewEl) supportViewEl.classList.toggle('active', editorActiveView === 'support');
        if (miscViewEl) miscViewEl.classList.toggle('active', editorActiveView === 'misc');
        if (addProductBtnEl) addProductBtnEl.hidden = editorActiveView !== 'products';
        if (addTeamMemberBtnEl) addTeamMemberBtnEl.hidden = editorActiveView !== 'misc';
        if (editorActiveView === 'support') fillSupportForm();
        adminViewLinks.forEach((link) => {
            link.classList.toggle('active', link.dataset.adminView === editorActiveView);
        });
        syncProductEditorState();
        renderHomeDashboard();
        if (editorActiveView === 'home' && !analyticsVisitsInflight) {
            void refreshAnalytics({ trigger: 'auto' });
        }
    }

    function setAdminView(view) {
        if (!copy[view]) return;
        commitOpenProductForm(editorActiveView === 'products');
        commitOpenTeamForm(editorActiveView === 'misc');
        syncSocialsFromInputs();
        renderEditorSocialPreview();
        editorActiveView = view;
        renderAdminView();
    }

    function getTeamEntries() {
        return editorData.team
            .map((member, index) => ({ member, index }))
            .sort((a, b) => {
                const bySort = toNumber(a.member.sortOrder, a.index + 1) - toNumber(b.member.sortOrder, b.index + 1);
                if (bySort !== 0) return bySort;
                return a.member.name.localeCompare(
                    b.member.name,
                    normalizedLocale === 'ua' ? 'uk' : normalizedLocale,
                );
            });
    }

    function getTeamCardSummary(member) {
        const source = String(member.description || '').replace(/\s+/g, ' ').trim();
        if (!source) return msg('noDescription');
        return source.length > 100 ? `${source.slice(0, 97).trimEnd()}...` : source;
    }

    function clearTeamForm() {
        if (teamFieldNameEl) teamFieldNameEl.value = '';
        if (teamFieldRoleEl) teamFieldRoleEl.value = '';
        if (teamFieldAvatarEl) teamFieldAvatarEl.value = '';
        if (teamFieldOrderEl) teamFieldOrderEl.value = '';
        if (teamFieldBioEl) teamFieldBioEl.value = '';
    }

    function fillTeamForm(member) {
        if (teamFieldNameEl) teamFieldNameEl.value = member.name;
        if (teamFieldRoleEl) teamFieldRoleEl.value = member.role;
        if (teamFieldAvatarEl) teamFieldAvatarEl.value = member.avatarUrl;
        if (teamFieldOrderEl) teamFieldOrderEl.value = member.sortOrder;
        if (teamFieldBioEl) teamFieldBioEl.value = member.description;
    }

    function renderTeamGrid() {
        if (teamGridRenderFrame) {
            cancelAnimationFrame(teamGridRenderFrame);
            teamGridRenderFrame = 0;
        }
        if (teamMemberCountEl) teamMemberCountEl.textContent = String(editorData.team.length);
        const entries = getTeamEntries();
        if (!teamGridEl) return;

        if (!entries.length) {
            teamGridEl.innerHTML = `<div class="dash-empty-state">${msg('noTeamCards')}</div>`;
            return;
        }

        teamGridEl.innerHTML = entries.map(({ member, index }) => `
            <article class="dash-team-card ${index === teamSelectedIndex ? 'selected' : ''}" data-select-team="${index}" tabindex="0" role="button" aria-pressed="${index === teamSelectedIndex ? 'true' : 'false'}">
                <div class="dash-team-card-head">
                    ${renderTeamAvatar(member, 'dash-team-avatar')}
                    <div class="dash-team-copy">
                        <h3>${escapeHtml(member.name)}</h3>
                        <p class="mono">${escapeHtml(member.role)}</p>
                    </div>
                </div>
                <div class="dash-team-desc">${escapeHtml(getTeamCardSummary(member))}</div>
                <div class="dash-team-actions">
                    <button type="button" class="dash-btn dash-sm" data-team-move-up="${index}">↑</button>
                    <button type="button" class="dash-btn dash-sm" data-team-move-down="${index}">↓</button>
                </div>
            </article>
        `).join('');
    }

    function openTeamEditor(index) {
        if (!editorData.team[index]) return;
        teamSelectedIndex = index;
        const member = editorData.team[index];
        if (teamEditorTitleEl) teamEditorTitleEl.textContent = `${msg('editing')} — ${member.name}`;
        fillTeamForm(member);
        if (teamEditorEl) {
            teamEditorEl.hidden = false;
            teamEditorEl.setAttribute('aria-hidden', 'false');
        }
        if (teamEditorEmptyEl) {
            teamEditorEmptyEl.hidden = true;
            teamEditorEmptyEl.setAttribute('aria-hidden', 'true');
        }
        renderTeamGrid();
    }

    function closeTeamEditor(renderGrid = true) {
        teamSelectedIndex = -1;
        if (teamEditorEl) {
            teamEditorEl.hidden = true;
            teamEditorEl.setAttribute('aria-hidden', 'true');
        }
        if (teamEditorEmptyEl) {
            teamEditorEmptyEl.hidden = false;
            teamEditorEmptyEl.setAttribute('aria-hidden', 'false');
        }
        if (teamEditorTitleEl) teamEditorTitleEl.textContent = msg('editingMember');
        clearTeamForm();
        if (renderGrid) renderTeamGrid();
    }

    function createEmptyTeamMember() {
        const count = editorData.team.length + 1;
        return normalizeTeamMember({
            id: `team-member-${Date.now()}-${++_editorIdSeq}`,
            name: msg('newMember'),
            role: msg('roleDefault'),
            avatarUrl: '',
            description: '',
            sortOrder: count,
        }, count - 1);
    }

    function syncSelectedTeamMemberFromForm() {
        if (teamSelectedIndex < 0 || !editorData.team[teamSelectedIndex]) return false;
        const current = editorData.team[teamSelectedIndex];
        editorData.team[teamSelectedIndex] = normalizeTeamMember({
            ...current,
            name: teamFieldNameEl?.value,
            role: teamFieldRoleEl?.value,
            avatarUrl: teamFieldAvatarEl?.value,
            description: teamFieldBioEl?.value,
            sortOrder: toNumber(teamFieldOrderEl?.value, current.sortOrder || teamSelectedIndex + 1),
        }, teamSelectedIndex);
        scheduleSyncDraftControls();
        return true;
    }

    function commitOpenTeamForm(refreshGrid = true) {
        if (!teamEditorEl || teamEditorEl.hidden) return false;
        if (!syncSelectedTeamMemberFromForm()) return false;
        const member = editorData.team[teamSelectedIndex];
        if (member && teamEditorTitleEl) {
            teamEditorTitleEl.textContent = `${msg('editing')} — ${member.name}`;
        }
        if (refreshGrid) renderTeamGrid();
        return true;
    }

    function syncTeamDraftFromInputs(refreshGrid = true) {
        if (!syncSelectedTeamMemberFromForm()) return false;
        const member = editorData.team[teamSelectedIndex];
        if (member && teamEditorTitleEl) {
            teamEditorTitleEl.textContent = `${msg('editing')} — ${member.name}`;
        }
        if (refreshGrid) renderTeamGrid();
        return true;
    }

    function selectTeamMember(index) {
        commitOpenTeamForm();
        openTeamEditor(index);
    }

    function moveTeamMember(index, direction) {
        commitOpenTeamForm(false);
        const ordered = getTeamEntries();
        const position = ordered.findIndex((item) => item.index === index);
        const swapItem = ordered[position + direction];
        if (position < 0 || !swapItem) return;

        const reordered = ordered.map((item) => item.index);
        [reordered[position], reordered[position + direction]] = [reordered[position + direction], reordered[position]];
        reordered.forEach((memberIndex, order) => {
            editorData.team[memberIndex].sortOrder = order + 1;
        });

        renderTeamGrid();
        if (teamSelectedIndex >= 0) openTeamEditor(teamSelectedIndex);
        syncDraftControls();
    }

    function addTeamMember() {
        commitOpenTeamForm(false);
        editorData.team.push(createEmptyTeamMember());
        openTeamEditor(editorData.team.length - 1);
        syncDraftControls();
        emitToast(msg('toastTeamAdded'), 'success');
    }

    function deleteTeamMember() {
        if (teamSelectedIndex < 0 || !editorData.team[teamSelectedIndex]) return;
        if (!window.confirm(msg('confirmDeleteTeamMember'))) return;

        editorData.team.splice(teamSelectedIndex, 1);
        if (!editorData.team.length) {
            closeTeamEditor(false);
            renderTeamGrid();
            syncDraftControls();
            emitToast(msg('toastTeamRemoved'), 'success');
            return;
        }

        const nextIndex = Math.min(teamSelectedIndex, editorData.team.length - 1);
        openTeamEditor(nextIndex);
        syncDraftControls();
        emitToast(msg('toastTeamRemoved'), 'success');
    }

    function syncEditorTabs() {
        editorPanelEl.querySelectorAll('.dash-tab-btn').forEach((button) => {
            button.classList.toggle('active', button.dataset.tab === editorActiveTab);
        });
        editorPanelEl.querySelectorAll('.dash-tab-panel').forEach((panel) => {
            panel.classList.toggle('active', panel.dataset.panel === editorActiveTab);
        });
    }

    function setEditorTab(tab) {
        editorActiveTab = ['tab-main', 'tab-content', 'tab-media', 'tab-publish', 'tab-route'].includes(tab) ? tab : 'tab-main';
        syncEditorTabs();
    }

    function fillEditorForm(product) {
        if (editorFieldNameEl) editorFieldNameEl.value = product.title;
        if (editorFieldSlugEl) editorFieldSlugEl.value = product.id;
        if (editorFieldTagEl) editorFieldTagEl.value = product.tag;
        if (editorFieldVersionEl) editorFieldVersionEl.value = product.version;
        if (editorFieldOrderEl) editorFieldOrderEl.value = product.sortOrder;
        if (editorFieldStageEl) editorFieldStageEl.value = product.flag;
        if (editorFieldToneEl) editorFieldToneEl.value = product.tone;
        if (editorFieldStatusEl) editorFieldStatusEl.value = product.status;
        if (editorFieldDescEl) editorFieldDescEl.value = product.summary;
        if (editorFieldInstructionsEl) editorFieldInstructionsEl.value = product.instructions.join('\n');
        if (editorFieldNoteEl) editorFieldNoteEl.value = product.note;
        if (editorFieldShowcaseEl) editorFieldShowcaseEl.checked = product.featured;
        if (editorFieldShowcaseOrderEl) editorFieldShowcaseOrderEl.value = product.featuredOrder;
        if (editorFieldDownloadEl) editorFieldDownloadEl.value = product.downloadUrl;
        if (editorFieldDownloadNameEl) editorFieldDownloadNameEl.value = product.downloadName || '';
        if (editorFieldSourceEl) editorFieldSourceEl.value = product.sourceUrl;
        if (editorFieldAutoRouteRedirectEl) editorFieldAutoRouteRedirectEl.checked = Boolean(product.autoRouteRedirect);
        if (routeModuleCategoryEl && !routeModuleCategoryEl.value) routeModuleCategoryEl.value = 'player';
        renderRouteModuleEditor();
        renderProductUploadMeta();
        renderMediaGallery();
        renderMediaVideo();
        syncEditorTabs();
    }

    function renderEditorGrid() {
        if (editorGridRenderFrame) {
            cancelAnimationFrame(editorGridRenderFrame);
            editorGridRenderFrame = 0;
        }
        if (editorTotalCountEl) editorTotalCountEl.textContent = String(editorData.products.length);
        if (editorShowcaseCountEl) editorShowcaseCountEl.textContent = String(editorData.products.filter((item) => item.featured).length);

        const entries = getEditorEntries();
        if (!entries.length) {
            editorProductGridEl.innerHTML = `<div class="dash-empty-state">${msg('searchEmpty')}</div>`;
            return;
        }

        editorProductGridEl.innerHTML = entries.map(({ product, index }) => {
            const toneClass = product.tone === 'green' ? 'tone-green' : 'tone-red';
            const metaParts = [
                product.id || 'product',
                product.version ? `v${product.version}` : '',
                product.featured
                    ? msg('showcase')
                    : '',
            ].filter(Boolean);

            return `
                <article class="dash-product-card ${toneClass} ${index === editorSelectedIndex ? 'selected' : ''}" data-select-product="${index}" tabindex="0" role="button" aria-pressed="${index === editorSelectedIndex ? 'true' : 'false'}">
                    <div class="dash-product-cover">
                        <div class="dash-product-avatar">${escapeHtml(getProductInitials(product.title))}</div>
                        ${renderEditorStageBadge(product.flag)}
                    </div>
                    <div class="dash-product-info">
                        <div class="dash-product-kicker">${escapeHtml(metaParts.join(' · '))}</div>
                        <h3>${escapeHtml(product.title)}</h3>
                        <p>${escapeHtml(getEditorCardSummary(product))}</p>
                    </div>
                    <div class="dash-product-actions">
                        <span class="dash-product-order">#${escapeHtml(String(toNumber(product.sortOrder, index + 1)))}</span>
                        <button type="button" class="dash-btn dash-sm" data-move-up="${index}">↑</button>
                        <button type="button" class="dash-btn dash-sm" data-move-down="${index}">↓</button>
                    </div>
                </article>
            `;
        }).join('');
    }

    function openProductEditor(index) {
        if (!editorData.products[index]) return;
        editorSelectedIndex = index;
        const product = editorData.products[index];
        if (editorTitleEl) editorTitleEl.textContent = `${msg('editing')} — ${product.title}`;
        fillEditorForm(product);
        syncProductEditorState();
        renderEditorGrid();
    }

    function closeProductEditor(renderGrid = true) {
        editorSelectedIndex = -1;
        if (editorTitleEl) editorTitleEl.textContent = msg('editing');
        clearEditorForm();
        syncProductEditorState();
        if (renderGrid) renderEditorGrid();
    }

    function disarmEditorAccess() {
        editorAccessArmed = false;
        if (editorAccessTimer) {
            clearTimeout(editorAccessTimer);
            editorAccessTimer = null;
        }
    }

    function armEditorAccess() {
        disarmEditorAccess();
        editorAccessArmed = true;
        editorAccessTimer = window.setTimeout(() => {
            disarmEditorAccess();
        }, 12000);
    }

    function resetEditorDraftToSaved() {
        pendingProductUploads.clear();
        editorData = deepClone(savedSiteData);
        siteData = deepClone(savedSiteData);
        editorSelectedIndex = -1;
        teamSelectedIndex = -1;
        editorActiveTab = 'tab-main';
        editorSearchQuery = '';
        if (editorSearchEl) editorSearchEl.value = '';
        closeProductEditor(false);
        closeTeamEditor(false);
        fillSupportForm();
        fillSocialInputs();
        renderEditorGrid();
        renderTeamGrid();
        renderAdminView();
        renderSite(siteData);
        renderProductUploadMeta();
        syncDraftControls();
    }

    function openEditor() {
        disarmEditorAccess();
        editorData = deepClone(siteData);
        editorSelectedIndex = -1;
        teamSelectedIndex = -1;
        editorActiveTab = 'tab-main';
        editorActiveView = 'home';
        editorSearchQuery = '';
        if (editorSearchEl) editorSearchEl.value = '';
        closeProductEditor(false);
        closeTeamEditor(false);
        fillSupportForm();
        fillSocialInputs();
        renderEditorGrid();
        renderTeamGrid();
        renderAdminView();
        editorOverlayEl.classList.add('open');
        editorOverlayEl.setAttribute('aria-hidden', 'false');
        document.body.classList.add('editor-open');
        renderGitHubSyncTarget();
        renderProductUploadMeta();
        syncDraftControls();
    }

    function closeEditor({ force = false } = {}) {
        if (!force && hasUnsavedDraftChanges()) {
            const ok = window.confirm(msg('confirmCloseUnsaved'));
            if (!ok) return false;
            resetEditorDraftToSaved();
        }

        if (isStandaloneAdminPage) {
            if (window.history.length > 1) {
                window.history.back();
            } else {
                navigateAdminRoute(adminHomeHref);
            }
            return true;
        }

        editorOverlayEl.classList.remove('open');
        editorOverlayEl.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('editor-open');
        return true;
    }

    function createEmptyProduct() {
        const count = editorData.products.length + 1;
        return normalizeProduct({
            id: `new-product-${Date.now()}-${++_editorIdSeq}`,
            title: msg('newProduct'),
            version: 'x',
            tag: 'active',
            flag: '',
            status: 'active',
            featured: false,
            featuredOrder: count,
            sortOrder: count,
            tone: 'red',
            summary: '',
            instructions: [],
            sourceUrl: '',
            downloadUrl: '',
            detailUrl: '',
            note: '',
            autoRouteRedirect: false,
            routeModules: {},
        }, count - 1);
    }

    function readInstructionLines(value) {
        return String(value || '')
            .split('\n')
            .map((item) => item.trim())
            .filter(Boolean);
    }

    function syncSelectedProductFromForm() {
        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) return false;
        const current = editorData.products[editorSelectedIndex];
        let nextProduct = normalizeProduct({
            ...current,
            title: editorFieldNameEl?.value,
            id: editorFieldSlugEl?.value,
            tag: editorFieldTagEl?.value,
            version: editorFieldVersionEl?.value,
            sortOrder: toNumber(editorFieldOrderEl?.value, current.sortOrder || editorSelectedIndex + 1),
            flag: editorFieldStageEl?.value,
            tone: editorFieldToneEl?.value,
            status: editorFieldStatusEl?.value,
            summary: editorFieldDescEl?.value,
            instructions: readInstructionLines(editorFieldInstructionsEl?.value),
            note: editorFieldNoteEl?.value,
            featured: Boolean(editorFieldShowcaseEl?.checked),
            featuredOrder: toNumber(editorFieldShowcaseOrderEl?.value, current.featuredOrder || editorSelectedIndex + 1),
            downloadUrl: editorFieldDownloadEl?.value,
            downloadName: editorFieldDownloadNameEl?.value,
            sourceUrl: editorFieldSourceEl?.value,
            detailUrl: current.detailUrl,
            autoRouteRedirect: Boolean(editorFieldAutoRouteRedirectEl?.checked),
            routeModules: current.routeModules,
        }, editorSelectedIndex);

        const usedProductIds = new Set(
            editorData.products
                .map((product, index) => (index === editorSelectedIndex ? '' : String(product?.id || '').trim()))
                .filter(Boolean),
        );
        nextProduct = {
            ...nextProduct,
            id: makeUniqueId(nextProduct.id, usedProductIds, nextProduct.title),
        };

        nextProduct = syncPendingUploadForProduct(current, nextProduct, editorFieldDownloadEl?.value.trim() || '');
        editorData.products[editorSelectedIndex] = nextProduct;

        if (editorFieldSlugEl && editorFieldSlugEl.value !== nextProduct.id) {
            editorFieldSlugEl.value = nextProduct.id;
        }

        if (nextProduct.autoRouteRedirect) {
            editorData.products = editorData.products.map((product, index) => {
                if (index === editorSelectedIndex) return product;
                return { ...product, autoRouteRedirect: false };
            });
        }

        renderProductUploadMeta();
        scheduleSyncDraftControls();
        return true;
    }

    function commitOpenProductForm(refreshGrid = true) {
        if (!editorPanelEl.classList.contains('open')) return false;
        if (!syncSelectedProductFromForm()) return false;
        const product = editorData.products[editorSelectedIndex];
        if (product && editorTitleEl) {
            editorTitleEl.textContent = `${msg('editing')} — ${product.title}`;
        }
        if (refreshGrid) renderEditorGrid();
        return true;
    }

    function commitAllEditorState(refreshGrid = true) {
        commitOpenProductForm(refreshGrid);
        commitOpenTeamForm(refreshGrid);
        syncSocialsFromInputs();
        renderEditorSocialPreview();
        renderProductUploadMeta();
        syncDraftControls();
    }

    function syncProductDraftFromInputs(refreshGrid = true) {
        if (!syncSelectedProductFromForm()) return false;
        const product = editorData.products[editorSelectedIndex];
        if (product && editorTitleEl) {
            editorTitleEl.textContent = `${msg('editing')} — ${product.title}`;
        }
        if (refreshGrid) renderEditorGrid();
        return true;
    }

    function selectProduct(index) {
        commitOpenProductForm();
        openProductEditor(index);
    }

    function moveProduct(index, direction) {
        commitOpenProductForm(false);
        const ordered = getEditorEntries('');
        const position = ordered.findIndex((item) => item.index === index);
        const swapItem = ordered[position + direction];
        if (position < 0 || !swapItem) return;

        const reordered = ordered.map((item) => item.index);
        [reordered[position], reordered[position + direction]] = [reordered[position + direction], reordered[position]];
        reordered.forEach((productIndex, order) => {
            editorData.products[productIndex].sortOrder = order + 1;
        });

        renderEditorGrid();
        if (editorSelectedIndex >= 0) openProductEditor(editorSelectedIndex);
        syncDraftControls();
    }

    function addProduct() {
        commitOpenProductForm(false);
        editorData.products.push(createEmptyProduct());
        openProductEditor(editorData.products.length - 1);
        syncDraftControls();
        emitToast(msg('toastProductAdded'), 'success');
    }

    function deleteProduct() {
        if (editorSelectedIndex < 0 || !editorData.products[editorSelectedIndex]) return;
        if (!window.confirm(msg('confirmDeleteProduct'))) return;

        pendingProductUploads.delete(editorData.products[editorSelectedIndex].id);
        editorData.products.splice(editorSelectedIndex, 1);
        if (!editorData.products.length) editorData.products.push(createEmptyProduct());

        const nextIndex = Math.min(editorSelectedIndex, editorData.products.length - 1);
        openProductEditor(nextIndex);
        syncDraftControls();
        emitToast(msg('toastProductRemoved'), 'success');
    }

    function exportEditorJson() {
        const normalized = normalizeData(editorData);
        const blob = new Blob([JSON.stringify(normalized, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'site-content.json';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }

    async function importEditorJson(file) {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const normalized = normalizeData(parsed);
        pendingProductUploads.clear();
        applyDataToState(normalized);
        editorSelectedIndex = -1;
        teamSelectedIndex = -1;
        editorActiveTab = 'tab-main';
        editorActiveView = 'home';
        editorSearchQuery = '';
        if (editorSearchEl) editorSearchEl.value = '';
        closeProductEditor(false);
        closeTeamEditor(false);
        fillSupportForm();
        fillSocialInputs();
        renderEditorGrid();
        renderTeamGrid();
        renderAdminView();
        renderProductUploadMeta();
        syncDraftControls();
        emitToast(msg('toastJsonImported'), 'success');
    }

    function saveEditorDataLocally() {
        const normalized = applyEditorDataToPreview();
        const localSafeData = stripPendingUploadLinks(normalized);
        const stored = saveToLocalStorage(localSafeData);
        if (!stored) emitToast(msg('toastLocalQuotaExceeded'), 'warning');
        applyDataToState(localSafeData);
        renderProductUploadMeta();
        return { normalized: localSafeData, stored };
    }

    function handleApplyDraft() {
        commitAllEditorState();
        const hadUploads = hasStagedUploads();
        const { stored } = saveEditorDataLocally();
        refreshAdminAfterSave();
        emitToast(
            stored
                ? (hadUploads ? msg('toastSavedLocalWithFiles') : msg('toastSavedLocal'))
                : msg('toastSavedNoStorage'),
            stored && !hadUploads ? 'success' : 'info',
        );
    }

    function handleDiscardDraft() {
        if (!hasUnsavedDraftChanges()) return;
        if (!window.confirm(msg('confirmDiscard'))) return;
        resetEditorDraftToSaved();
        emitToast(msg('toastDraftDiscarded'), 'info');
    }

    function refreshAdminAfterSave() {
        fillSupportForm();
        fillSocialInputs();
        renderEditorGrid();
        renderTeamGrid();
        if (editorSelectedIndex >= 0 && editorData.products[editorSelectedIndex]) {
            fillEditorForm(editorData.products[editorSelectedIndex]);
        }
        if (teamSelectedIndex >= 0 && editorData.team[teamSelectedIndex]) {
            fillTeamForm(editorData.team[teamSelectedIndex]);
        }
        renderAdminView();
        renderProductUploadMeta();
        syncDraftControls();
    }

    const publisher = createGitHubPublisher({
        getPendingUploads: () => pendingProductUploads,
        clearPendingUploads: () => pendingProductUploads.clear(),
        renderProductUploadMeta,
        syncDraftControls,
        getMessage: (key, fallback = '') => msg(key) || fallback,
    });
    const { renderGitHubSyncTarget, saveToGitHub } = publisher;

    let _savingToGithub = false;

    async function handleSaveGithub() {
        if (_savingToGithub) return;
        _savingToGithub = true;
        if (saveGithubBtnEl) saveGithubBtnEl.disabled = true;
        commitAllEditorState();

        const previewNormalized = applyEditorDataToPreview();
        
        if (!saveToLocalStorage(previewNormalized)) {
            emitToast(msg('toastLocalQuotaExceeded'), 'warning');
        }

        try {
            const savedData = await saveToGitHub(previewNormalized);
            if (!saveToLocalStorage(savedData)) {
                emitToast(msg('toastLocalQuotaExceeded'), 'warning');
            }
            applyDataToState(savedData);
            
            const githubTokenEl = document.getElementById('githubToken');
            if (githubTokenEl) githubTokenEl.value = '';
            refreshAdminAfterSave();
            emitToast(
                msg('toastGithubSaved'),
                'success',
            );
        } catch (error) {
            refreshAdminAfterSave();
            emitToast(error?.message || msg('toastGithubFailed'), 'error');
        } finally {
            _savingToGithub = false;
            if (saveGithubBtnEl) saveGithubBtnEl.disabled = false;
        }
    }

    const clearLocalBtnEl = document.getElementById('clearLocalBtn');
    clearLocalBtnEl?.addEventListener('click', () => {
        if (!window.confirm(msg('confirmClearLocal'))) return;
        try {
            localStorage.clear();
            emitToast(msg('toastLocalCleared'), 'success');
            setTimeout(() => window.location.reload(), 500);
        } catch (error) {
            emitToast(msg('toastLocalClearFailed'), 'error');
        }
    });

    document.addEventListener('click', (event) => {
        const closeTrigger = event.target instanceof Element
            ? event.target.closest('[data-close-editor]')
            : null;
        if (closeTrigger) {
            closeEditor();
        }
    });

    editorAccessTriggerEl?.addEventListener('click', (event) => {
        if (!editorAccessArmed) return;
        event.preventDefault();
        sequenceBuffer = [];
        openEditor();
    });

    addProductBtnEl?.addEventListener('click', addProduct);
    addTeamMemberBtnEl?.addEventListener('click', addTeamMember);
    applyDraftBtnEl?.addEventListener('click', handleApplyDraft);
    discardDraftBtnEl?.addEventListener('click', handleDiscardDraft);
    homeApplyDraftBtnEl?.addEventListener('click', handleApplyDraft);
    homeDiscardDraftBtnEl?.addEventListener('click', handleDiscardDraft);

    const handleProductFieldMutation = () => {
        if (!syncProductDraftFromInputs(false)) return;
        scheduleEditorGridRender();
    };

    const handleTeamFieldMutation = () => {
        if (!syncTeamDraftFromInputs(false)) return;
        scheduleTeamGridRender();
    };

    [
        editorFieldNameEl,
        editorFieldSlugEl,
        editorFieldTagEl,
        editorFieldVersionEl,
        editorFieldOrderEl,
        editorFieldDescEl,
        editorFieldInstructionsEl,
        editorFieldNoteEl,
        editorFieldShowcaseOrderEl,
        editorFieldDownloadEl,
        editorFieldDownloadNameEl,
        editorFieldSourceEl,
    ].filter(Boolean).forEach((field) => {
        field.addEventListener('input', handleProductFieldMutation);
    });

    [
        editorFieldStageEl,
        editorFieldToneEl,
        editorFieldStatusEl,
        editorFieldShowcaseEl,
        editorFieldAutoRouteRedirectEl,
    ].filter(Boolean).forEach((field) => {
        field.addEventListener('change', handleProductFieldMutation);
    });

    [teamFieldNameEl, teamFieldRoleEl, teamFieldAvatarEl, teamFieldOrderEl, teamFieldBioEl]
        .filter(Boolean)
        .forEach((field) => {
            field.addEventListener('input', handleTeamFieldMutation);
        });

    editorFieldDownloadFileEl?.addEventListener('change', (event) => {
        const input = event.target;
        const file = input instanceof HTMLInputElement ? input.files?.[0] || null : null;
        stageProductDownloadFile(file);
    });

    clearDownloadFileBtnEl?.addEventListener('click', () => {
        clearStagedProductDownloadFile();
        emitToast(msg('toastFileRemoved'), 'info');
    });

    // Media input handlers
    mediaImageInputEl?.addEventListener('change', async (event) => {
        const input = event.target;
        const files = input instanceof HTMLInputElement ? Array.from(input.files || []) : [];
        for (const file of files) {
            await addMediaImage(file);
        }
        input.value = '';
    });

    mediaVideoInputEl?.addEventListener('change', async (event) => {
        const input = event.target;
        const file = input instanceof HTMLInputElement ? input.files?.[0] || null : null;
        if (file) {
            await addMediaVideo(file);
        }
        input.value = '';
    });

    mediaVideoUrlBtnEl?.addEventListener('click', () => {
        const url = mediaVideoUrlInputEl?.value || '';
        addMediaVideoUrl(url);
    });

    mediaVideoUrlInputEl?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const url = mediaVideoUrlInputEl?.value || '';
            addMediaVideoUrl(url);
        }
    });

    exportJsonBtnEl?.addEventListener('click', () => {
        commitAllEditorState();
        exportEditorJson();
        emitToast(msg('toastJsonExported'), 'success');
    });

    importJsonBtnEl?.addEventListener('click', () => importJsonInputEl?.click());

    importJsonInputEl?.addEventListener('change', async (event) => {
        const input = event.target;
        const file = input instanceof HTMLInputElement ? input.files?.[0] || null : null;
        if (!file) return;
        try {
            await importEditorJson(file);
        } catch {
            emitToast(msg('toastJsonImportFailed'), 'error');
        }
        input.value = '';
    });

    routeModuleCategoryEl?.addEventListener('change', () => {
        renderRouteModuleEditor();
    });

    addRouteModuleBtnEl?.addEventListener('click', () => {
        const routeModules = ensureSelectedProductRouteModules();
        if (!routeModules) return;
        const activeKey = getSelectedRouteModuleKey();
        (routeModules[activeKey] ??= []).push({
            name: msg('newFunction'),
            nameEn: '',
            enabled: true,
        });
        renderRouteModuleEditor();
        syncDraftControls();
    });

    [supportMinAmountEl, supportRoleNameEl].filter(Boolean).forEach((field) => {
        field.addEventListener('input', syncSupportMetaDraft);
        field.addEventListener('change', syncSupportMetaDraft);
    });

    addSupportButtonBtnEl?.addEventListener('click', () => {
        const supportPage = ensureSupportDraft();
        supportPage.buttons.push(createEmptySupportButton());
        renderSupportButtonsEditor();
        syncDraftControls();
    });

    addSupporterBtnEl?.addEventListener('click', () => {
        const supportPage = ensureSupportDraft();
        supportPage.supporters.unshift(createEmptySupporter());
        renderSupportersEditor();
        syncDraftControls();
    });

    supportButtonsListEl?.addEventListener('input', (event) => {
        const target = event.target instanceof HTMLInputElement ? event.target : null;
        if (!target) return;
        const field = target.dataset.supportButtonField;
        const index = Number(target.dataset.index);
        if (!field || Number.isNaN(index)) return;
        updateSupportButtonField(index, field, target.value);
    });

    supportButtonsListEl?.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('[data-remove-support-button]') : null;
        if (!target) return;
        const index = Number(target.getAttribute('data-remove-support-button'));
        const supportPage = ensureSupportDraft();
        if (!removeIndexedItem(supportPage.buttons, index)) return;
        renderSupportButtonsEditor();
        syncDraftControls();
    });

    supportersAdminListEl?.addEventListener('input', (event) => {
        const target = event.target instanceof HTMLInputElement ? event.target : null;
        if (!target) return;
        const field = target.dataset.supporterField;
        const index = Number(target.dataset.index);
        if (!field || Number.isNaN(index)) return;
        updateSupporterField(index, field, target.value);
    });

    supportersAdminListEl?.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('[data-remove-supporter]') : null;
        if (!target) return;
        const index = Number(target.getAttribute('data-remove-supporter'));
        const supportPage = ensureSupportDraft();
        if (!removeIndexedItem(supportPage.supporters, index)) return;
        renderSupportersEditor();
        syncDraftControls();
    });

    routeModuleListEl?.addEventListener('input', (event) => {
        const target = event.target instanceof HTMLInputElement ? event.target : null;
        if (!target) return;

        const routeModules = ensureSelectedProductRouteModules();
        if (!routeModules) return;
        const activeKey = getSelectedRouteModuleKey();
        const activeItems = routeModules[activeKey];

        if (target.hasAttribute('data-route-module-name')) {
            const index = Number(target.getAttribute('data-route-module-name'));
            if (!isValidListIndex(activeItems, index)) return;
            activeItems[index].name = target.value;
            syncDraftControls();
            return;
        }

        if (target.hasAttribute('data-route-module-name-en')) {
            const index = Number(target.getAttribute('data-route-module-name-en'));
            if (!isValidListIndex(activeItems, index)) return;
            activeItems[index].nameEn = target.value;
            syncDraftControls();
        }
    });

    routeModuleListEl?.addEventListener('change', (event) => {
        const target = event.target instanceof HTMLInputElement ? event.target : null;
        if (!target) return;

        const routeModules = ensureSelectedProductRouteModules();
        if (!routeModules) return;
        const activeKey = getSelectedRouteModuleKey();
        const activeItems = routeModules[activeKey];

        if (target.hasAttribute('data-route-module-enabled')) {
            const index = Number(target.getAttribute('data-route-module-enabled'));
            if (!isValidListIndex(activeItems, index)) return;
            activeItems[index].enabled = target.checked;
            syncDraftControls();
        }
    });

    routeModuleListEl?.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('[data-route-module-remove]') : null;
        if (!target) return;
        const routeModules = ensureSelectedProductRouteModules();
        if (!routeModules) return;
        const activeKey = getSelectedRouteModuleKey();
        const index = Number(target.getAttribute('data-route-module-remove'));
        if (!removeIndexedItem(routeModules[activeKey], index)) return;
        renderRouteModuleEditor();
        syncDraftControls();
    });

    adminViewLinks.forEach((link) => {
        link.addEventListener('click', (event) => {
            event.preventDefault();
            setAdminView(link.dataset.adminView);
        });
    });

    editorSearchEl?.addEventListener('input', (event) => {
        editorSearchQuery = event.target.value;
        scheduleEditorGridRender();
    });

    [socialYoutubeEl, socialDiscordEl, socialTelegramEl].filter(Boolean).forEach((field) => {
        field.addEventListener('input', () => {
            syncSocialsFromInputs();
            renderEditorSocialPreview();
            syncDraftControls();
        });
        field.addEventListener('change', () => {
            syncSocialsFromInputs();
            renderEditorSocialPreview();
            syncDraftControls();
        });
    });

    editorProductGridEl.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest('button');
        if (button?.hasAttribute('data-move-up')) {
            moveProduct(Number(button.getAttribute('data-move-up')), -1);
            return;
        }
        if (button?.hasAttribute('data-move-down')) {
            moveProduct(Number(button.getAttribute('data-move-down')), 1);
            return;
        }
        const card = target?.closest('[data-select-product]');
        if (card) selectProduct(Number(card.getAttribute('data-select-product')));
    });

    editorProductGridEl.addEventListener('keydown', (event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;
        const card = target?.closest('[data-select-product]');
        if (!card) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        selectProduct(Number(card.getAttribute('data-select-product')));
    });

    teamGridEl?.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest('button');
        if (button?.hasAttribute('data-team-move-up')) {
            moveTeamMember(Number(button.getAttribute('data-team-move-up')), -1);
            return;
        }
        if (button?.hasAttribute('data-team-move-down')) {
            moveTeamMember(Number(button.getAttribute('data-team-move-down')), 1);
            return;
        }
        const card = target?.closest('[data-select-team]');
        if (card) selectTeamMember(Number(card.getAttribute('data-select-team')));
    });

    teamGridEl?.addEventListener('keydown', (event) => {
        const target = event.target instanceof HTMLElement ? event.target : null;
        const card = target?.closest('[data-select-team]');
        if (!card) return;
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        selectTeamMember(Number(card.getAttribute('data-select-team')));
    });

    editorPanelEl.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest('.dash-tab-btn');
        if (!button) return;
        setEditorTab(button.dataset.tab || 'tab-main');
    });

    closeProductEditorBtnEl?.addEventListener('click', () => closeProductEditor());
    deleteProductBtnEl?.addEventListener('click', deleteProduct);
    closeTeamEditorBtnEl?.addEventListener('click', () => closeTeamEditor());
    deleteTeamMemberBtnEl?.addEventListener('click', deleteTeamMember);
    saveGithubBtnEl?.addEventListener('click', () => { void handleSaveGithub(); });
    refreshAnalyticsBtnEl?.addEventListener('click', () => { void refreshAnalytics({ trigger: 'manual' }); });

    window.addEventListener('online', () => { if (editorActiveView === 'home') refreshAnalytics({ trigger: 'auto' }); });
    window.addEventListener('offline', () => { if (editorActiveView === 'home') renderContentOverview(); });

    window.addEventListener('beforeunload', (event) => {
        if (editorOverlayEl.classList.contains('open') && hasUnsavedDraftChanges()) {
            event.preventDefault();
            event.returnValue = '';
        }
    });

    document.addEventListener('keydown', (event) => {
        if (editorOverlayEl.classList.contains('open')) {
            if (event.key === 'Escape') closeEditor();
            return;
        }

        const tag = document.activeElement?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

        sequenceBuffer.push(event.key);
        if (sequenceBuffer.length > SECRET_SEQUENCE.length) sequenceBuffer.shift();

        const matches = SECRET_SEQUENCE.every((key, index) => sequenceBuffer[index] === key);
        if (matches) {
            sequenceBuffer = [];
            armEditorAccess();
        }
    });

    async function initialize() {
        renderGitHubSyncTarget();
        await initializeData();
        closeProductEditor(false);
        closeTeamEditor(false);
        fillSupportForm();
        fillSocialInputs();
        renderEditorGrid();
        renderTeamGrid();
        renderAdminView();
        renderProductUploadMeta();
        setupMediaDragDrop();
        setupMediaActionsDelegation();
        syncDraftControls();
        if (isStandaloneAdminPage) openEditor();
    }

    return { initialize };
}

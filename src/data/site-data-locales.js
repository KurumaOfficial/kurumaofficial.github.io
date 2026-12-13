/**
 * @fileoverview Locale overlays for bundled default site data.
 * These strings are applied only when current stored values still match
 * the original Russian defaults, so admin edits keep precedence.
 * @module data/site-data-locales
 */

export const SITE_DATA_LOCALE_OVERRIDES = Object.freeze({
    en: Object.freeze({
        products: Object.freeze({
            'strange-visuals': Object.freeze({
                tag: 'active',
                status: 'active',
                summary: 'Customize the Minecraft interface, hitbox colors and target effects. Version 2.1.2 also imports Pulse profiles.',
                instructions: Object.freeze([
                    'In your launcher, select Minecraft 1.21.11 and install Fabric Loader 0.20.1 or later.',
                    'Place Strange-2.1.2.jar in your mods folder, replacing any previous version of the mod.',
                    'Launch this Minecraft profile with Java 21 or later.',
                ]),
                note: 'The mod file is available via the button below.',
                // Per-item English names live alongside the Russian originals
                // in DEFAULT_SITE_DATA (routeModules[*].nameEn). The renderer
                // picks `nameEn` for the EN locale; no overlay is needed here.
            }),
            'aleph-minecraft-launcher': Object.freeze({
                title: 'AMCLauncher',
                summary: 'Minecraft launcher by Aleph Studio. Open source, free. In development.',
                note: 'The launcher is in development.',
            }),
            'aleph-trust': Object.freeze({
                summary: 'Minecraft server plugin by Aleph Studio. Subscription model, closed source. Early concept.',
                note: 'Early concept. Details will appear later.',
            }),
            'next-release': Object.freeze({
                title: 'Unknown',
                tag: 'frozen',
                status: 'frozen',
                summary: 'This slot is reserved for the next public Aleph Studio release.',
                note: 'Details will appear later.',
            }),
            'third-project': Object.freeze({
                title: 'Unknown',
                tag: 'abandoned',
                status: 'abandoned',
                summary: 'This slot is reserved for the next public Aleph Studio release.',
                note: 'Details will appear later.',
            }),
        }),
        team: Object.freeze({
            'team-member-01': Object.freeze({
                role: 'Founder',
                description: 'Sets the studio direction, owns key decisions and keeps the project moving as a whole.',
            }),
            'team-member-02': Object.freeze({
                role: 'Administrator',
                description: 'Playboy, billionaire, philanthropist',
            }),
            'team-member-03': Object.freeze({
                role: 'Developer',
                description: 'Keeps the project in order, understands the bigger picture and closes the hardest tasks. Tech lead.',
            }),
            'team-member-04': Object.freeze({
                role: 'Junior Developer',
                description: 'Helps with bugs, support and smaller fixes. Watches issues and breaks down errors.',
            }),
            'team-member-1781008791243-1': Object.freeze({
                role: 'Staff',
                description: 'Always online',
            }),
            'team-member-1785807031088-1': Object.freeze({
                role: 'Developer',
                description: 'Genius, billionaire, playboy, philanthropist.',
            }),
            'team-member-boxingharmoni': Object.freeze({
                role: 'Developer',
                description: "— Something isn't working?\nTry again. A-a-a-a-a still not working again? Well then I can't help you here, bro, turn to the Lord",
            }),
        }),
        supportPage: Object.freeze({
            buttons: Object.freeze({
                'support-funpay': Object.freeze({
                    label: 'Support',
                    note: 'Visa / Mastercard / SBP',
                }),
                'support-donationalerts': Object.freeze({
                    label: 'Support',
                    note: 'Visa / Mastercard / MIR / SBP / SberPay / YooMoney / QIWI / WebMoney / PayPal / Apple Pay / Google Pay / Crypto / Mobile payments',
                }),
            }),
        }),
    }),
    ua: Object.freeze({
        products: Object.freeze({
            'strange-visuals': Object.freeze({
                tag: 'active',
                status: 'active',
                summary: 'Налаштовуйте інтерфейс Minecraft, кольори хітбоксів та ефекти навколо цілі. У версії 2.1.2 можна імпортувати профілі Pulse.',
                instructions: Object.freeze([
                    'У лаунчері виберіть Minecraft 1.21.11 і встановіть Fabric Loader 0.20.1 або новіший.',
                    'Помістіть Strange-2.1.2.jar у папку mods, замінивши попередню версію мода.',
                    'Запустіть цей профіль Minecraft з Java 21 або новішою.',
                ]),
                note: 'Файл мода доступний за кнопкою нижче.',
                // Module names fall back to the Russian originals on the UA
                // route by design — these short labels read fine in Russian
                // and an extra translation layer would only add admin work.
            }),
            'aleph-minecraft-launcher': Object.freeze({
                title: 'AMCLauncher',
                summary: 'Лаунчер для Minecraft від Aleph Studio. Відкритий код, безкоштовно. У розробці.',
                note: 'Лаунчер знаходиться в розробці.',
            }),
            'aleph-trust': Object.freeze({
                summary: 'Плагін для Minecraft-серверів від Aleph Studio. Підписочна модель, закритий код. Ранній концепт.',
                note: 'Ранній концепт. Подробиці зʼявляться пізніше.',
            }),
            'next-release': Object.freeze({
                title: 'Невідомо',
                tag: 'frozen',
                status: 'frozen',
                summary: 'Цей слот зарезервовано під наступний публічний реліз Aleph Studio.',
                note: 'Подробиці зʼявляться пізніше.',
            }),
            'third-project': Object.freeze({
                title: 'Невідомо',
                tag: 'abandoned',
                status: 'abandoned',
                summary: 'Цей слот зарезервовано під наступний публічний реліз Aleph Studio.',
                note: 'Подробиці зʼявляться пізніше.',
            }),
        }),
        team: Object.freeze({
            'team-member-01': Object.freeze({
                role: 'Засновник',
                description: 'Формує напрям студії, відповідає за ключові рішення та загальний вектор розвитку проєкту.',
            }),
            'team-member-02': Object.freeze({
                role: 'Адміністратор',
                description: 'Плейбой, мільярдер, філантроп',
            }),
            'team-member-03': Object.freeze({
                role: 'Розробник',
                description: 'Тримає проєкт у порядку, бачить загальну картину й закриває найскладніші задачі. Техлід.',
            }),
            'team-member-04': Object.freeze({
                role: 'Молодший розробник',
                description: 'Допомагає з багами, підтримкою та дрібними правками. Стежить за проблемами й розбирає помилки.',
            }),
            'team-member-1781008791243-1': Object.freeze({
                role: 'Персонал',
                description: 'Завжди в мережі',
            }),
            'team-member-1785807031088-1': Object.freeze({
                role: 'Розробник',
                description: 'Геній, мільярдер, плейбой, філантроп.',
            }),
            'team-member-boxingharmoni': Object.freeze({
                role: 'Розробник',
                description: '— Щось не працює?\nспробуй заново. А-а-а-а-а і заново не виходить, ну тоді я тут не допоможу, рідний, звертайся до господа',
            }),
        }),
        supportPage: Object.freeze({
            buttons: Object.freeze({
                'support-funpay': Object.freeze({
                    label: 'Підтримати',
                    note: 'Visa / Mastercard / СБП',
                }),
                'support-donationalerts': Object.freeze({
                    label: 'Підтримати',
                    note: 'Visa / Mastercard / МИР / СБП / SberPay / YooMoney / QIWI / WebMoney / PayPal / Apple Pay / Google Pay / Крипта / Мобільні платежі',
                }),
            }),
        }),
    }),
});

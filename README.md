# ЦАИС ЕОП Dashboard

Статичен dashboard за преглед на публикувани обществени поръчки от отворените OCDS данни на ЦАИС ЕОП.

Приложението е подготвено за публикуване в GitHub Pages. Не изисква backend, база данни или инсталация на допълнителни библиотеки.

## Какво включва

- автоматично зареждане на предходния ден при отваряне;
- избор на дата и бутон за предходен ден;
- филтри по възложител, предмет, ключови думи, CPV код и тип събитие;
- сортиране по възложител, предмет, стойност и срок;
- цветово кодиране по стойност в EUR;
- любими възложители, запазени локално в браузъра;
- линк за преглед на процедурата;
- CSV export.

## Файлове

- `index.html` - страницата на dashboard-а;
- `styles.css` - дизайнът;
- `app.js` - логиката за зареждане, филтриране и сортиране;
- `cpv-bg.json` - CPV описания;
- `.nojekyll` - казва на GitHub Pages да публикува файловете като обикновен статичен сайт;
- `server.py` - незадължителен локален сървър за тест на компютър.

## Локален тест

### Mac / Linux

```bash
python3 server.py
```

След това отворете:

```text
http://127.0.0.1:8765/
```

### Windows

```bash
python server.py
```

След това отворете:

```text
http://127.0.0.1:8765/
```

## Публикуване в GitHub Pages през браузъра

1. Влезте в https://github.com
2. Натиснете бутона `+` горе вдясно и изберете `New repository`.
3. Въведете име, например `cais-eop-dashboard`.
4. Изберете `Public`, ако искате страницата да е достъпна за колеги без GitHub акаунт.
5. Не е нужно да добавяте README от GitHub, защото този пакет вече има README.
6. Натиснете `Create repository`.
7. В новото repository натиснете `uploading an existing file` или `Add file` -> `Upload files`.
8. Качете всички файлове от тази папка директно в основата на repository-то:
   - `index.html`
   - `styles.css`
   - `app.js`
   - `cpv-bg.json`
   - `README.md`
   - `.nojekyll`
   - `.gitignore`
   - `server.py`
9. Натиснете `Commit changes`.
10. Отворете `Settings` -> `Pages`.
11. Под `Build and deployment`, при `Source`, изберете `Deploy from a branch`.
12. При `Branch` изберете `main` и папка `/root`.
13. Натиснете `Save`.
14. Изчакайте 1-3 минути.
15. На същата страница `Settings` -> `Pages` GitHub ще покаже линк от вида:

```text
https://USERNAME.github.io/cais-eop-dashboard/
```

Този линк може да се изпраща на колеги.

## Публикуване през Terminal / Command Prompt

Първо създайте празно repository в GitHub, например `cais-eop-dashboard`.

След това в тази папка изпълнете:

```bash
git init
git add .
git commit -m "Initial GitHub Pages version"
git branch -M main
git remote add origin https://github.com/USERNAME/cais-eop-dashboard.git
git push -u origin main
```

После включете GitHub Pages:

1. Отворете repository-то в GitHub.
2. Влезте в `Settings` -> `Pages`.
3. Изберете `Deploy from a branch`.
4. Изберете `main` и `/root`.
5. Натиснете `Save`.

## Обновяване след промени

Ако редактирате dashboard-а по-късно:

```bash
git add .
git commit -m "Update dashboard"
git push
```

GitHub Pages ще публикува новата версия автоматично след кратко изчакване.

## Важни бележки

- Данните се зареждат директно от `https://storage.eop.bg`.
- Любимите възложители се пазят само в браузъра на конкретния потребител.
- Ако избраният ден няма публикуван файл от ЦАИС ЕОП, dashboard-ът ще покаже съобщение за неуспешно зареждане.
- Ако repository-то е публично, всички качени файлове са публични. Не добавяйте вътрешни документи, пароли или лични данни.

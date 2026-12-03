<div align="center">
  <img src="dashboard/public/favicon.png" alt="Логотип QA AI Agent" width="88">
  <h1>QA AI Agent</h1>
  <p>AI-powered UI &amp; API Testing Platform</p>
  <p>
    <img src="https://img.shields.io/badge/React-20232A?logo=react" alt="React">
    <img src="https://img.shields.io/badge/JavaScript-323330?logo=javascript" alt="JavaScript">
    <img src="https://img.shields.io/badge/Node.js-233056?logo=nodedotjs" alt="Node.js">
    <img src="https://img.shields.io/badge/Playwright-2EAD33?logo=playwright" alt="Playwright">
    <img src="https://img.shields.io/badge/Groq-3B2F2F" alt="Groq">
    <img src="https://img.shields.io/badge/Vite-646CFF?logo=vite" alt="Vite">
  </p>
</div>

## Overview

QA AI Agent автоматизирует UI- и API-тестирование локальных веб-приложений с помощью AI и Playwright. Пользователь описывает, что нужно проверить, а агент составляет тестовый план, выполняет проверки и формирует тест-кейсы, предварительные баг-репорты и отчёты.

Для генерации тестовых сценариев используется Groq API с моделью GPT-OSS-20B. Поддержка других AI-провайдеров возможна при дальнейшем расширении проекта.

## Demo

<img src="docs/screenshots/ui-test-plan.png" alt="Интерфейс QA AI Agent: тестовый план, покрытие требований и запуск UI-проверок" width="1920">

_План UI-проверок перед запуском._

<div align="center">
  <img src="docs/screenshots/demo.gif" alt="Анимация работы QA AI Agent: выполнение UI-проверок, результаты и просмотр тест-кейса" width="1280">
</div>

_Демонстрация выполнения проверок и просмотра результатов._

<details>
<summary>Посмотреть все скриншоты</summary>
<br>
<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/screenshots/connect-local-app.jpg"><img src="docs/screenshots/connect-local-app.jpg" alt="Подключение локального приложения" width="800"></a><br>
      <small>Подключение приложения.</small>
    </td>
    <td width="50%" valign="top">
      <a href="docs/screenshots/api-test-plan.png"><img src="docs/screenshots/api-test-plan.png" alt="План тестирования API" width="800"></a><br>
      <small>План API-проверок.</small>
    </td>
  </tr>
  <tr>
    <td colspan="2" valign="top">
      <a href="docs/screenshots/api-test-results.png"><img src="docs/screenshots/api-test-results.png" alt="Результаты отрицательного контроля API и предварительный баг-репорт" width="1920"></a><br>
      <small>Отрицательный контроль API: намеренно неверное ожидание.</small>
    </td>
  </tr>
</table>
</details>

## Technology Stack

- **Frontend:** React, JavaScript, CSS, Vite.
- **Backend:** Node.js.
- **AI:** Groq API, GPT-OSS-20B.
- **Testing:** Playwright, Chromium, Node.js Test Runner.
- **Storage:** локальные JSON-файлы.

В проекте есть 69 автоматических тестов агента и 8 проверок демонстрационного API.

## Installation

1. Установите Node.js 22.12 или новее и npm.
2. Из корня проекта установите зависимости, Chromium и соберите интерфейс:

   ```bash
   npm run workspace:setup
   ```

3. Создайте `.env` на основе `.env.example` и укажите свой ключ в `GROQ_API_KEY`.
4. Запустите приложение:

   ```bash
   npm run workspace
   ```

5. Откройте [http://127.0.0.1:5190/](http://127.0.0.1:5190/).

Для примера API в отдельном терминале выполните:

```bash
npm run demo:api
```

Адрес: [http://127.0.0.1:4107/](http://127.0.0.1:4107/).

Без ключа Groq доступны ручные сценарии и технические проверки. Приложение предназначено для доверенных локальных тестовых сайтов с тестовыми данными. Передача задачи и сведений о странице в Groq требует согласия пользователя.

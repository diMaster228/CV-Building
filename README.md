<div align="center">

# 📄 CV-Building

**Автоматизированная система анализа, структурирования и сборки технических резюме (CV)**  
на базе Google Apps Script, веб-интерфейса и двухэтапного ИИ-пайплайна.

![Google Apps Script](https://img.shields.io/badge/Google%20Apps%20Script-4285F4?style=for-the-badge&logo=google&logoColor=white)
![LLM Pipeline](https://img.shields.io/badge/LLM-Two--Stage%20Pipeline-8A2BE2?style=for-the-badge)
![Google Docs](https://img.shields.io/badge/Google%20Docs-Automation-34A853?style=for-the-badge&logo=googledocs&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-Web%20Form-E34F26?style=for-the-badge&logo=html5&logoColor=white)

[О проекте](#-о-проекте) •
[Как это работает](#%EF%B8%8F-как-это-работает) •
[Возможности](#-ключевые-возможности) •
[Структура](#-структура-репозитория) •
[Быстрый старт](#-быстрый-старт)

</div>

---

## 🎯 О проекте

Подготовка технического резюме под требования конкретного клиента или роли обычно занимает часы ручной работы: нужно вычитать исходные данные, переструктурировать проекты, выровнять матрицу навыков и аккуратно сверстать документ по единому стандарту.

**CV-Building** автоматизирует этот процесс от начала до конца:
1. **ИИ-промпты** извлекают факты из исходного резюме и преобразуют их в чистую структуру под нужную роль.
2. **Веб-форма (`Form.html`)** принимает подготовленные данные.
3. **Модульный движок на Google Apps Script** автоматически собирает готовый, отформатированный документ на основе выбранного шаблона.

---

## ⚙️ Как это работает

```mermaid
flowchart LR
    A[📥 Исходные данные<br/>и запрос] --> B[🔍 Analyzer Prompt<br/>Извлечение фактов]
    B --> C[✍️ Builder Prompt<br/>Генерация под роль]
    C --> D[🖥️ Web-форма<br/>Form.html]
    D --> E{⚙️ Main.gs & Core.gs<br/>Оркестрация}
    E --> F[📄 ModulePage1<br/>Профиль и Summary]
    E --> G[🛠️ ModuleSkills<br/>Матрица навыков]
    E --> H[💼 ModuleProjects<br/>Опыт и проекты]
    F & G & H --> I[✅ Готовое CV<br/>в Google Docs]
```

---

## ✨ Ключевые возможности

| Компонент | Что делает |
| :--- | :--- |
| 🧠 **Двухэтапный ИИ-пайплайн** | Разделение логики на анализ (`analyzer_prompt.txt`) и генерацию (`builder_prompt.txt`) снижает риск галлюцинаций и держит строгий формат вывода. |
| 🧩 **Модульная архитектура** | Генерация титульной страницы, навыков и проектного опыта вынесена в отдельные модули — любой блок легко доработать или отключить. |
| 🖥️ **Удобный веб-интерфейс** | Встроенная HTML-форма (`Form.html`) позволяет запускать сборку документа без прямого редактирования кода. |
| 📑 **Ролевые шаблоны и QA** | В комплекте идут базовые DOCX-шаблоны под направления **Power Platform**, **SharePoint** и **Copilot Studio**, а также чек-лист проверки качества. |

---

## 📂 Структура репозитория

```text
CV-Building/
├── src/                          # Исходный код Google Apps Script
│   ├── appsscript.json           # Манифест и разрешения проекта
│   ├── Config.gs                 # Конфигурация (ID шаблонов и папок)
│   ├── Core.gs                   # Базовые операции с Google Docs / Drive
│   ├── Main.gs                   # Точка входа и оркестрация сборки
│   ├── Form.html                 # Интерфейс веб-формы
│   ├── FormHandler.gs            # Валидация и обработка данных из формы
│   ├── ModulePage1.gs            # Сборка первой страницы (профиль, summary)
│   ├── ModuleSkills.gs           # Сборка матрицы технологий и навыков
│   ├── ModuleProjects.gs         # Сборка коммерческого опыта и проектов
│   └── Utils.gs                  # Вспомогательные утилиты форматирования
├── prompts/                      # Системные промпты для LLM
│   ├── analyzer_prompt.txt       # Этап 1: анализ и извлечение данных
│   └── builder_prompt.txt        # Этап 2: формирование итогового текста CV
├── templates/                    # Шаблоны входящих запросов
│   └── CV_REQUEST_TEMPLATE.txt
├── docs/                         # Базовые шаблоны, инструкции и чек-лист
│   ├── BASE TEMPLATE Copilot Studio.docx
│   ├── BASE TEMPLATE Power Platfrom.docx
│   ├── BASE TEMPLATE SharePoint.docx
│   ├── CV Build Process - Checklist.docx
│   ├── CV Building.docx
│   ├── template_instructions.md
│   └── template_instructions.pdf
└── data/                         # Тестовые наборы данных
    ├── structure.txt
    └── test.txt
```

---

## 🚀 Быстрый старт

### 1. Подготовьте шаблоны в Google Drive
Загрузите нужные `.docx` шаблоны из папки `docs/` на ваш Google Диск и сохраните их в формате **Google Docs** (*Файл → Сохранить как документ Google*).

### 2. Создайте проект Google Apps Script
Откройте [script.google.com](https://script.google.com/) и создайте новый проект. Перенесите туда файлы из папки `src/` вручную или через CLI-утилиту `clasp`:

```bash
npm install -g @google/clasp
clasp login
clasp create --title "CV-Building" --rootDir ./src
clasp push
```

### 3. Настройте конфигурацию
Откройте `src/Config.gs` и подставьте актуальные идентификаторы:
* ID ваших Google Docs шаблонов;
* ID целевой папки в Google Drive, куда будут сохраняться готовые резюме.

### 4. Запустите сборку резюме
1. Прогоните исходные данные кандидата через `prompts/analyzer_prompt.txt`, а затем через `prompts/builder_prompt.txt`.
2. Откройте веб-форму `Form.html` (через развёртывание Web App или боковую панель в Google Docs).
3. Вставьте подготовленные данные и нажмите кнопку генерации — готовый документ появится в указанной папке на Google Диске.

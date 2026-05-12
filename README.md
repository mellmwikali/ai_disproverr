# AI Disprover System

> [!NOTE]
> AI Disprover is a web-plugin project that utilizes Machine Learning models to detect different media types as either AI-generated or Non-AI generated content.
>
> The demo for the extension is depicted in the video below.
> 

https://github.com/user-attachments/assets/53ee92bb-411a-425c-9203-ead6d074c1ca


> [!NOTE]
> The supported media types include:
> 1. Text. The supported text formats include:
>     - Plain text
>     - Markdown
>     - PDFs
>
> 2. Images. Thee supported image formats include:
>    - JPEG
>    - PNG
>    - GIF
>    - BMP
>    - WEBP
>
> 3. Videos. The supported video formats include:
>    - MP4
>    - Quicktime
>    - WEBM
>    - x-msvideo
>
> The models used to analyze the supported media types include:
> - For text, we have distilbert-base-uncased
> - For images, we have ResNet-50
> - For videos, we have R3D-18
>
> Ensure you have navigated into the backend folder and its structure is as follows:
> backend/
>   - disprover/ (The Django project folder containing the global project settings)
>   - final_models/ (The folder containing the active models used for analysis)
>   - finetuned_models/ (A folder for containing finetuned models based on the datasets uploaded in the Django admin interface)
>   - image_classifier/ (The Django application for the image classifier model)
>   - media/ (the folder that stores the uploaded datasets for the three models to be used for future finetuning)
>   - text_classifier/ (The Django application for the text classifier model)
>   - video_classifier/ (The Django applicaiton for the video classifier model)
>   - training_notebooks/ (The folder containing the training parameters used to train the initial models)
>
> The file requirements.txt contains the dependencies and libraries used for the backend. To ensure that you can smoothly run the backend, ensure that you have **pip** installed. Check out this [guide](https://pip.pypa.io/en/stable/installation/) to install it based on your Operating System.
>
> Once **pip** is installed in your computer, run the following command to install the project dependencies: **pip install -r requirements.txt**
>
> Once you have installed the dependencies, you can start the dev server by running the command **python manage.py runserver**.
>
> Once the server runs without any errors, you are good to go.
>
>
> Navigate into the frontend folder and its structure will be as follows:
>
> frontend/
>
>   1. app/ (app router)
>
>       - popup (Folder containing the extension popup page)
>
>       - favicon.ico
>
>       - globals.css
>
>       - layout.tsx
>
>       - page.tsx
>
>   2. components/
>
>       - The uploadArea component for the file upload frontend logic
>
>   3. extension/
>
>       - content-script.js (Script that runs inside the web page to read and modify the page's DOM)
>
>       - service-worker.js (Script that takes the content from content-script.js and sends it to the backend)
>
>   4. lib/
>
>       - api.ts (Script that defines functions that send data to the backend using the APIs and interface configuration specifications from config.ts and types.ts respectively)
>
>       - config.ts (Script that defines the configurations for the project in terms of APIs)
>
>       - types.ts (Script that defines the interface for the request and response for the backend)
>
>   5. node_modules/ (Folder containing the frontend dependencies)
>
>   6. out/ (The transpiled Extension folder to load into the browser)
>
>       - icons/ (The file containing the 16x16, 48x48, and 128x128 icons for the extension)
>
>       - next/
>
>       - popup/
>
>       - scripts/
>
>       - 404.html
>
>       - favicon.ico
>
>       - file.svg
>
>       - globe.svg
>
>       - index.html
>
>       - index.txt
>
>       - manifest.json
>
>       - next.svg
>
>       - popup.html
>
>       - popup.txt
>
>       - vercel.svg
>
>       - window.svg
>
>   7. public/
>
>       - icons/ (contains all the icons used for the frontend)
>
>       - scripts/ (empty folder)
>
>   8. scripts/
>
>       - build-extension.mjs (A Javascript file that uses the ES modules format that bundles the content and service worker scripts together with API endpoints and the popup.html files into the out folder)
>
>   9. src/ (folder containing the service-worker.ts and content-script.ts)
>
>       - background/service-worker.ts
>
>       - content/content-script.ts
>
>   10. package.json
>
>       - The configuration file that lists all dependencies, scripts to run the project, and metadata used by bundlers and other tools
>
>   11. tsconfig.json (A file that defines the rules for the Typescript compiler to follow)

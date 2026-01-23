# AI Disprover System Backend

> [!IMPORTANT]
> The backend of this project is intended to analyze the media types a user uploads in the frontend through the exposed APIs. The APIs then check the content type and if the uploaded content type's MIME type is valid, the media type is then loaded into the model for classification.
>
> The results of the model classification are then sent to the frontend to be displayed to the user.

> [!TIP]
> Use the requirements.txt in this directory to install the required packages to run the backend server.
>
> Some settings in the project have been configured to use .env files. You need to configure the **CORS_ALLOWED_ORIGINS** and the **Django SECRET_KEY** to use an .env file for the server to run.
>
> The routes for this server are as follows:
>   - **admin/** for the admin dashboard
>   - **api_text/** for the text_classifier application
>       - **detect-text/** for calling the view that checks if the file extension is valid and loads the text_classifier model
>   - **api_image/** for the image_classifier application
>       - **classify-image/** for calling the view that checks if the file extension is valid and loads the image_classifier model
>   - **api_video/** for the video_classifier application
>       - **classify-video/** for calling the view that checks if the file extension is valid and loads the video_Classifier model

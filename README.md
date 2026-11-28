# Hotel Skyline

This repository contains the Hotel Skyline booking application:

- `Backend/` — Django REST API and room inventory management
- `Frontend/` — React and Vite application

## Run locally

Start the backend from `Backend/`:

```powershell
python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

Start the frontend from `Frontend/`:

```powershell
npm install
npm run dev
```

The frontend defaults to `http://127.0.0.1:8000` for the API. Set
`VITE_API_BASE_URL` to override it. Set `DJANGO_SECRET_KEY` for deployments;
the built-in key is only a local development placeholder.

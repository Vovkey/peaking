# PEAKING

_A rpg habit tracker_

This project was made for hack club terra, which theme this week was ***PEAK***. I think a self-improvement app is perferct for becoming the ***PEAK***est version of yourself. If you have any ideas, dm me on slack @dgmautner. Have fun and become ***PEAK***

peaking is a habit tracker which helps you organize and achive youre daily goals.

## Quickstart

## Run the prebuilt Linux executable

Download `peaking-linux` from the latest [Release](../../releases/latest). It is a single file with everything built in, so you do **not** need Node.js. It runs on 64-bit Linux (x86-64) and needs a PostgreSQL database.

### 1. Start a database

The quickest way is Docker:

```bash
docker run -d --name peaking-db \
  -e POSTGRES_USER=peaking_user \
  -e POSTGRES_PASSWORD=peaking_password \
  -e POSTGRES_DB=peaking \
  -p 5432:5432 postgres:16
```

If port 5432 is already taken, use `-p 5433:5432` and change `5432` to `5433` in the URLs below. If you already have your own PostgreSQL, skip this and use your own user, password and database name in the URLs.


### 2. Create the tables (once)

This step needs a clone of this repo, because the table definitions come from Prisma:

```bash
git clone https://github.com/Vovkey/peaking.git
cd peaking
npm install
env DATABASE_URL="postgresql://peaking_user:peaking_password@localhost:5432/peaking" npx prisma db push
```


### 3. Run it

```bash
chmod +x peaking-linux
env DATABASE_URL="postgresql://peaking_user:peaking_password@localhost:5432/peaking" PORT=3000 ./peaking-linux
```

Open http://localhost:3000.

- On first launch it unpacks itself into `~/.cache/peaking` (about 70 MB). Set `PEAKING_HOME` to use another folder.
- A default character is created automatically on first load, so no seeding is needed.
- `DATABASE_URL` is required. Without it, the program prints a short help message and exits.

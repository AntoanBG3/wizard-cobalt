# how to run an instance
this tutorial will help you run your own instance of the wizard-cobalt api. it is adapted from [cobalt's guide](https://github.com/imputnet/cobalt/blob/main/docs/run-an-instance.md). to run the web page as well, use the compose file in the [README](/README.md#quickstart).

if your instance is public-facing, you should also [protect it from abuse](/docs/protect-an-instance.md) using turnstile or api keys or both.

## using docker compose (recommended)
docker builds the image from this repository. you need to have `docker` and `docker-compose` installed and configured.

if you need help with installing docker, you can find more information here:
- [how to install docker](https://docs.docker.com/engine/install/)
- [how to install docker compose](https://docs.docker.com/compose/install/)

## how to run it with docker:
1. create a folder for the config file, something like this:
    ```sh
    mkdir wizard-cobalt
    ```

2. go to that folder, and create a docker compose config file:
    ```sh
    cd wizard-cobalt && nano docker-compose.yml
    ```
    this example uses `nano`, but any other text editor works.

3. copy and paste the [sample config from here](examples/docker-compose.example.yml) and edit it to your needs.
    make sure to replace default URLs with your own or the api won't work correctly.

4. finally, start the container (from the same folder). the first start builds the image, which takes a few minutes:
    ```sh
    docker compose up -d
    ```

if you want your instance to support services that require authentication to view public content, create `cookies.json` file in the same directory as `docker-compose.yml`. example cookies file [can be found here](examples/cookies.example.json).

to update later, run `docker compose build --pull && docker compose up -d`.

it's highly recommended to use a reverse proxy (such as nginx) if you want your instance to face the public internet. look up tutorials online.

## run the api outside of docker (useful for local development)
requirements:
- node.js >= 20
- git
- pnpm

1. clone the repo: `git clone https://github.com/AntoanBG3/wizard-cobalt.git`.
2. go to api directory: `cd wizard-cobalt/api`.
3. install dependencies: `pnpm install`.
4. create `.env` file in the same directory.
5. add needed environment variables to `.env` file. only `API_URL` is required.
    - if you don't know what api url to use for local development, use `http://localhost:9000/`.
6. start the api: `pnpm start`.

### ubuntu 22.04 workaround
`nscd` needs to be installed and running so that the `ffmpeg-static` binary can resolve DNS ([cobalt#101](https://github.com/imputnet/cobalt/issues/101#issuecomment-1494822258)):

```bash
sudo apt install nscd
sudo service nscd start
```

## list of environment variables
[this section has moved](/docs/api-env-variables.md) to a dedicated document that is way easier to understand and maintain. go check it out!

ARG PARENT_VERSION=2.5.2-node22.13.1
ARG PARENT_RUNTIME_VERSION=${PARENT_VERSION}
ARG PARENT_DEV_VERSION=${PARENT_VERSION}
ARG NPM_VERSION=11.6.4
ARG PORT=3000
ARG PORT_DEBUG=9229

FROM defradigital/node-development:${PARENT_DEV_VERSION} AS development

ENV TZ="Europe/London"

ARG PARENT_DEV_VERSION
ARG NPM_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node-development:${PARENT_DEV_VERSION}

ARG PORT
ARG PORT_DEBUG
ENV PORT=${PORT}
EXPOSE ${PORT} ${PORT_DEBUG}

COPY --chown=node:node --chmod=755 package*.json ./
RUN npm install --global npm@${NPM_VERSION} \
    && npm cache clean --force
RUN npm install --ignore-scripts
COPY --chown=node:node . .
RUN npm install tar@7.5.19 minimatch@10.2.3 glob@11.1.0 brace-expansion@2.1.2 ip-address@10.3.1 picomatch@4.0.4 --force
RUN npm run build

CMD [ "npm", "run", "dev" ]

FROM development AS production_build

ENV NODE_ENV=production

RUN npm run build

FROM defradigital/node:${PARENT_RUNTIME_VERSION} AS production

ENV TZ="Europe/London"

# Add curl to template.
# CDP PLATFORM HEALTHCHECK REQUIREMENT
USER root
ARG NPM_VERSION
RUN apk upgrade --no-cache \
    && apk add --no-cache curl \
    && npm install --global npm@${NPM_VERSION} \
    && npm cache clean --force

USER node

ARG PARENT_RUNTIME_VERSION
LABEL uk.gov.defra.ffc.parent-image=defradigital/node:${PARENT_RUNTIME_VERSION}

COPY --from=production_build /home/node/package*.json ./
COPY --from=production_build /home/node/.server ./.server/
COPY --from=production_build /home/node/.public/ ./.public/

RUN npm ci --omit=dev  --ignore-scripts

ARG PORT
ENV PORT=${PORT}
EXPOSE ${PORT}

CMD [ "node", "." ]

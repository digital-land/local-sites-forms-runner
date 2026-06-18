import 'dotenv/config';
import Hapi from '@hapi/hapi';
import plugin from '@defra/forms-engine-plugin';
import yar from '@hapi/yar';
import crumb from '@hapi/crumb';
import inert from '@hapi/inert';
import pino from 'hapi-pino';
import path from 'path';
import yaml from 'js-yaml';
import { readFile } from 'fs/promises';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const init = async () => {
    const server = Hapi.server({
        port: process.env.PORT || 3000,
        cache: [
            {
                name: 'session',
                provider: {
                    constructor: (await import('@hapi/catbox-memory')).Engine
                }
            }
        ]
    });

    // Register the dependent plugins
    await server.register(pino);
    await server.register(inert);
    await server.register(crumb);

    await server.register({
        plugin: yar,
        options: {
            cookieOptions: {
                password: process.env.SESSION_PASSWORD || 'ENTER_YOUR_SESSION_COOKIE_PASSWORD_HERE', // Must be > 32 chars
                isSecure: process.env.NODE_ENV === 'production'
            }
        }
    });

    const appRoot = __dirname;
    console.log(`Application root: ${appRoot}`);
    const paths = [path.join(appRoot, 'forms')];

    const formsServiceInstance = {
        getFormMetadata: async (slug: string) => {
            console.log(`getFormMetadata called for slug: ${slug}`);
            const now = new Date();
            const author = {
                createdAt: now,
                createdBy: { id: 'user', displayName: 'Username' },
                updatedAt: now,
                updatedBy: { id: 'user', displayName: 'Username' }
            };

            const metadata: any = {
                organisation: 'Defra',
                teamName: 'Team name',
                teamEmail: 'team@defra.gov.uk',
                notificationEmail: 'team@defra.gov.uk',
                submissionGuidance: "Thanks for your submission, we'll be in touch",
                ...author,
                live: author
            };

            if (slug === 'test-form') {
                return {
                    ...metadata,
                    id: 'test-form',
                    title: 'Test Form',
                    slug: 'test-form'
                };
            }

            if (slug === 'unicorn-breeder') {
                return {
                    ...metadata,
                    id: 'unicorn-breeder',
                    title: 'Register as a unicorn breeder',
                    slug: 'unicorn-breeder',
                    startPage: '/whats-your-name'
                };
            }

            if (slug === 'call-for-sites') {
                return {
                    ...metadata,
                    id: 'call-for-sites',
                    title: 'Call for sites',
                    slug: 'call-for-sites',
                    startPage: '/your-name'
                };
            }
            
            return null;
        },
        getFormDefinition: async (id: string) => {
            console.log(`getFormDefinition called for id: ${id}`);
            if (id === 'test-form') {
                const formPath = path.join(appRoot, 'forms', 'test-form.json');
                const formContent = await readFile(formPath, 'utf8');
                return JSON.parse(formContent);
            }
            if (id === 'unicorn-breeder') {
                const formPath = path.join(appRoot, 'forms', 'register-as-a-unicorn-breeder.yaml');
                const formContent = await readFile(formPath, 'utf8');
                return yaml.load(formContent);
            }
            if (id === 'call-for-sites') {
                const formPath = path.join(appRoot, 'forms', 'call-for-sites.yaml');
                const formContent = await readFile(formPath, 'utf8');
                return yaml.load(formContent);
            }
            return null;
        },
        // Backwards compatibility if needed
        getForm: async (id: string) => {
            console.log(`getForm called for id: ${id}`);
            return formsServiceInstance.getFormDefinition(id);
        }
    };

    await server.register({
        plugin,
        options: {
            baseUrl: process.env.BASE_URL || 'http://localhost:3005',
            cache: 'session',
            nunjucks: {
                baseLayoutPath: 'layout.njk', 
                paths: [path.join(appRoot, 'templates'), ...paths]
            },
            services: {
                formsService: formsServiceInstance
            },
            viewContext: async () => {
                return {
                    "greeting": "Hello"
                };
            }
        }
    });

    console.log('Registering routes...');

    server.route({
        method: 'GET',
        path: '/',
        handler: () => {
            return `
                <h1>Welcome to Local Sites</h1>
                <p>Hapi service with Defra forms ready.</p>
                <ul>
                    <li><a href="/test-form/start">Try the test form (JSON)</a></li>
                    <li><a href="/unicorn-breeder/whats-your-name">Register as a unicorn breeder (YAML)</a></li>
                    <li><a href="/call-for-sites/your-name">Call for sites (Local Planning Authority)</a></li>
                </ul>
            `;
        }
    });

    server.route({
        method: 'GET',
        path: '/public/{param*}',
        handler: {
            directory: {
                path: path.join(appRoot, 'public'),
                redirectToSlash: true,
                index: true,
            }
        }
    });

    // Determine the govuk-frontend assets path
    const govukFrontendAssetsPath = path.join(appRoot, 'node_modules', 'govuk-frontend', 'dist', 'govuk', 'assets');
    
    server.route({
        method: 'GET',
        path: '/assets/{param*}',
        handler: {
            directory: {
                path: govukFrontendAssetsPath,
                redirectToSlash: true,
                index: false,
            }
        }
    });

    await server.start();
    console.log(`Server running on: ${server.info.uri}`);
};

process.on('unhandledRejection', (err) => {
    console.error(err);
    process.exit(1);
});

init();



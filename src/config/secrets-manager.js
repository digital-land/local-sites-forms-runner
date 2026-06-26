import {
  SecretsManagerClient,
  GetSecretValueCommand
} from '@aws-sdk/client-secrets-manager'

let secretsManagerClient

/**
 * Get or create the Secrets Manager client
 * @returns {SecretsManagerClient}
 */
function getSecretsManagerClient() {
  if (!secretsManagerClient) {
    secretsManagerClient = new SecretsManagerClient()
  }
  return secretsManagerClient
}

/**
 * Retrieve a secret from AWS Secrets Manager
 * @param {string} secretName - The name or ARN of the secret
 * @returns {Promise<Record<string, string>>} - The secret object
 * @throws {Error} - If secret retrieval fails
 */
export async function getSecret(secretName) {
  try {
    const client = getSecretsManagerClient()
    const command = new GetSecretValueCommand({ SecretId: secretName })
    const response = await client.send(command)
    // Parse the secret value
    if (response.SecretString) {
      return JSON.parse(response.SecretString)
    }

    if (response.SecretBinary) {
      const secretBinary = Buffer.from(response.SecretBinary, 'base64')
      return JSON.parse(secretBinary.toString('utf-8'))
    }

    throw new Error('Secret does not contain SecretString or SecretBinary')
  } catch (error) {
    console.error(
      { error, secretName },
      'Failed to retrieve secret from Secrets Manager'
    )

    throw error
  }
}

/**
 * Retrieve a specific value from a secret
 * @param {string} secretName - The name or ARN of the secret
 * @param {string} key - The key within the secret object
 * @returns {Promise<string>} - The secret value
 * @throws {Error} - If secret or key doesn't exist
 */
export async function getSecretValue(secretName, key) {
  try {
    const secret = await getSecret(secretName)

    if (!(key in secret)) {
      throw new Error(`Key '${key}' not found in secret '${secretName}'`)
    }

    return secret[key]
  } catch (error) {
    console.error(
      { error, secretName, key },
      'Failed to retrieve secret value from Secrets Manager'
    )
    throw error
  }
}

/**
 * Load environment variables from AWS Secrets Manager
 * Useful for loading all secrets at application startup
 * @param {string} secretName - The name or ARN of the secret in Secrets Manager
 * @returns {Promise<void>}
 */
export async function loadSecretsFromManager(secretName) {
  try {
    console.log({ secretName }, 'Loading secrets from AWS Secrets Manager')

    const secrets = await getSecret(secretName)

    // Merge secrets into process.env, but don't override existing env vars
    // This allows environment variables to take precedence
    Object.entries(secrets).forEach(([key, value]) => {
      if (!process.env[key]) {
        process.env[key] = value
      }
    })

    console.log(
      { secretName, keysLoaded: Object.keys(secrets).length },
      'Successfully loaded secrets from AWS Secrets Manager'
    )
  } catch (error) {
    console.error(
      { error, secretName },
      'Failed to load secrets from AWS Secrets Manager'
    )
    throw error
  }
}

/**
 * Close the Secrets Manager client connection
 * @returns {void}
 */
export function closeSecretsManager() {
  if (secretsManagerClient) {
    secretsManagerClient.destroy()
    secretsManagerClient = null
  }
}

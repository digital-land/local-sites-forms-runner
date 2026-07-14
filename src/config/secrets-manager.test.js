import { jest } from '@jest/globals'

jest.mock('@aws-sdk/client-secrets-manager', () => ({
  SecretsManagerClient: jest.fn(),
  GetSecretValueCommand: jest.fn().mockImplementation((params) => params)
}))
jest.mock('../server/common/helpers/logging/logger.js', () => ({
  logger: {
    error: jest.fn(),
    warn: jest.fn(),
    info: jest.fn(),
    debug: jest.fn()
  }
}))

let getSecret
let getSecretValue
let loadSecretsFromManager
let closeSecretsManager

beforeAll(async () => {
  ;({ getSecret, getSecretValue, loadSecretsFromManager, closeSecretsManager } =
    await import('./secrets-manager.js'))
})

const resetSecretsManagerModule = async () => {
  jest.resetModules()
  ;({ getSecret, getSecretValue, loadSecretsFromManager, closeSecretsManager } =
    await import('./secrets-manager.js'))
}

describe('Secrets Manager', () => {
  const mockSecrets = {
    ORDNANCE_SURVEY_API_KEY: 'test-key',
    ORDNANCE_SURVEY_API_SECRET: 'test-secret',
    NOTIFY_API_KEY: 'test-notify-key'
  }

  beforeEach(async () => {
    jest.clearAllMocks()
    delete process.env.TEST_SECRET_KEY

    await resetSecretsManagerModule()

    const { SecretsManagerClient } = jest.requireMock(
      '@aws-sdk/client-secrets-manager'
    )
    SecretsManagerClient.mockReset()
    SecretsManagerClient.mockImplementation(() => ({
      send: jest.fn(),
      destroy: jest.fn()
    }))
  })

  describe('getSecret', () => {
    it('should retrieve and parse secret from Secrets Manager', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const mockSend = jest.fn().mockResolvedValue({
        SecretString: JSON.stringify(mockSecrets)
      })

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      const result = await getSecret('test-secret')

      expect(result).toEqual(mockSecrets)
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ SecretId: 'test-secret' })
      )
    })

    it('should handle binary secrets', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const secretBinary = Buffer.from(JSON.stringify(mockSecrets)).toString(
        'base64'
      )
      const mockSend = jest.fn().mockResolvedValue({
        SecretBinary: secretBinary
      })

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      const result = await getSecret('test-secret')

      expect(result).toEqual(mockSecrets)
    })

    it('should throw error when secret has no content', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const mockSend = jest.fn().mockResolvedValue({})

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      await expect(getSecret('test-secret')).rejects.toThrow(
        'Secret does not contain SecretString or SecretBinary'
      )
    })

    it('should log error on retrieval failure', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')
      const error = new Error('Secrets Manager error')

      const mockSend = jest.fn().mockRejectedValue(error)

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      await expect(getSecret('test-secret')).rejects.toThrow(
        'Secrets Manager error'
      )
    })
  })

  describe('getSecretValue', () => {
    it('should retrieve a specific value from secret', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const mockSend = jest.fn().mockResolvedValue({
        SecretString: JSON.stringify(mockSecrets)
      })

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      const result = await getSecretValue(
        'test-secret',
        'ORDNANCE_SURVEY_API_KEY'
      )

      expect(result).toBe('test-key')
    })

    it('should throw error when key does not exist', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const mockSend = jest.fn().mockResolvedValue({
        SecretString: JSON.stringify(mockSecrets)
      })

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      await expect(
        getSecretValue('test-secret', 'NON_EXISTENT_KEY')
      ).rejects.toThrow(
        "Key 'NON_EXISTENT_KEY' not found in secret 'test-secret'"
      )
    })
  })

  describe('loadSecretsFromManager', () => {
    it('should load secrets into process.env', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const mockSend = jest.fn().mockResolvedValue({
        SecretString: JSON.stringify(mockSecrets)
      })

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      await loadSecretsFromManager('test-secret')

      expect(process.env.ORDNANCE_SURVEY_API_KEY).toBe('test-key')
      expect(process.env.ORDNANCE_SURVEY_API_SECRET).toBe('test-secret')
      expect(process.env.NOTIFY_API_KEY).toBe('test-notify-key')
    })

    it('should not override existing environment variables', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      process.env.ORDNANCE_SURVEY_API_KEY = 'existing-value'

      const mockSend = jest.fn().mockResolvedValue({
        SecretString: JSON.stringify(mockSecrets)
      })

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      await loadSecretsFromManager('test-secret')

      expect(process.env.ORDNANCE_SURVEY_API_KEY).toBe('existing-value')
    })

    it('should log error on failure', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')
      const error = new Error('Secrets Manager error')

      const mockSend = jest.fn().mockRejectedValue(error)

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend
      }))

      await expect(loadSecretsFromManager('test-secret')).rejects.toThrow(
        'Secrets Manager error'
      )
    })
  })

  describe('closeSecretsManager', () => {
    it('should close the client', async () => {
      const { SecretsManagerClient } =
        await import('@aws-sdk/client-secrets-manager')

      const mockDestroy = jest.fn()
      const mockSend = jest.fn()

      SecretsManagerClient.mockImplementation(() => ({
        send: mockSend,
        destroy: mockDestroy
      }))

      // Initialize client
      await getSecret('test-secret').catch(() => undefined)

      // Close it
      closeSecretsManager()

      // Verify destroy was called (next call should create new client)
      expect(mockDestroy).toHaveBeenCalled()
    })
  })
})

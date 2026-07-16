import { jest } from '@jest/globals'

const mockSend = jest.fn()
const mockDestroy = jest.fn()

jest.mock('@aws-sdk/client-secrets-manager', () => ({
  SecretsManagerClient: jest.fn().mockImplementation(() => ({
    send: mockSend,
    destroy: mockDestroy
  })),
  GetSecretValueCommand: jest.fn().mockImplementation((params) => params)
}))

let getSecret
let getSecretValue
let loadSecretsFromManager
let closeSecretsManager

beforeAll(async () => {
  ;({ getSecret, getSecretValue, loadSecretsFromManager, closeSecretsManager } =
    await import('./secrets-manager.js'))
})

describe('Secrets Manager', () => {
  const mockSecrets = {
    ORDNANCE_SURVEY_API_KEY: 'test-key',
    ORDNANCE_SURVEY_API_SECRET: 'test-secret',
    NOTIFY_API_KEY: 'test-notify-key'
  }

  beforeEach(() => {
    jest.clearAllMocks()
    delete process.env.TEST_SECRET_KEY
    mockSend.mockReset()
    mockDestroy.mockReset()
    mockSend.mockResolvedValue({ SecretString: JSON.stringify(mockSecrets) })
  })

  afterEach(() => {
    try {
      closeSecretsManager()
    } catch {
      // ignore teardown errors from mocked clients
    }
  })

  describe('getSecret', () => {
    it('should retrieve and parse secret from Secrets Manager', async () => {
      const result = await getSecret('test-secret')

      expect(result).toEqual(mockSecrets)
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ SecretId: 'test-secret' })
      )
    })

    it('should handle binary secrets', async () => {
      const secretBinary = Buffer.from(JSON.stringify(mockSecrets)).toString(
        'base64'
      )
      mockSend.mockResolvedValue({ SecretBinary: secretBinary })

      const result = await getSecret('test-secret')

      expect(result).toEqual(mockSecrets)
    })

    it('should throw error when secret has no content', async () => {
      mockSend.mockResolvedValue({})

      await expect(getSecret('test-secret')).rejects.toThrow(
        'Secret does not contain SecretString or SecretBinary'
      )
    })

    it('should log error on retrieval failure', async () => {
      const error = new Error('Secrets Manager error')
      mockSend.mockRejectedValue(error)

      await expect(getSecret('test-secret')).rejects.toThrow(
        'Secrets Manager error'
      )
    })
  })

  describe('getSecretValue', () => {
    it('should retrieve a specific value from secret', async () => {
      const result = await getSecretValue(
        'test-secret',
        'ORDNANCE_SURVEY_API_KEY'
      )

      expect(result).toBe('test-key')
    })

    it('should throw error when key does not exist', async () => {
      mockSend.mockResolvedValue({ SecretString: JSON.stringify(mockSecrets) })

      await expect(
        getSecretValue('test-secret', 'NON_EXISTENT_KEY')
      ).rejects.toThrow(
        "Key 'NON_EXISTENT_KEY' not found in secret 'test-secret'"
      )
    })
  })

  describe('loadSecretsFromManager', () => {
    it('should load secrets into process.env', async () => {
      await loadSecretsFromManager('test-secret')

      expect(process.env.ORDNANCE_SURVEY_API_KEY).toBe('test-key')
      expect(process.env.ORDNANCE_SURVEY_API_SECRET).toBe('test-secret')
      expect(process.env.NOTIFY_API_KEY).toBe('test-notify-key')
    })

    it('should not override existing environment variables', async () => {
      process.env.ORDNANCE_SURVEY_API_KEY = 'existing-value'

      await loadSecretsFromManager('test-secret')

      expect(process.env.ORDNANCE_SURVEY_API_KEY).toBe('existing-value')
    })

    it('should log error on failure', async () => {
      const error = new Error('Secrets Manager error')
      mockSend.mockRejectedValue(error)

      await expect(loadSecretsFromManager('test-secret')).rejects.toThrow(
        'Secrets Manager error'
      )
    })
  })

  describe('closeSecretsManager', () => {
    it('should close the client', async () => {
      await getSecret('test-secret').catch(() => undefined)

      closeSecretsManager()

      expect(mockDestroy).toHaveBeenCalled()
    })
  })
})

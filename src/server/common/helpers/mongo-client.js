import { MongoClient } from 'mongodb'
import { config } from '~/src/config/config.js'

let mongoClient
let mongoDb

async function getMongoDb() {
  if (mongoDb) {
    return mongoDb
  }

  const uri = config.get('mongo.uri')
  const dbName = config.get('mongo.db')
  const tlsCaFile = config.get('mongo.tlsCaFile')

  if (!uri) {
    throw new Error(
      'MongoDB URI is not configured. Set MONGO_URI to enable persistence.'
    )
  }

  // tlsCaFile is only set for AWS DocumentDB, which presents an AWS-issued
  // certificate that isn't in the default trust store (unlike Atlas, which
  // uses a public CA and needs no extra options).
  const options = tlsCaFile ? { tls: true, tlsCAFile: tlsCaFile } : {}

  mongoClient = new MongoClient(uri, options)
  await mongoClient.connect()
  mongoDb = mongoClient.db(dbName)
  return mongoDb
}

export async function getUserAnswers(id) {
  const db = await getMongoDb()
  const collection = db.collection(config.get('mongo.collection'))
  return collection.findOne({ _id: id })
}

export async function createSaveAndExitRecord(doc) {
  const db = await getMongoDb()
  const collection = db.collection(config.get('mongo.saveAndExitCollection'))
  return collection.insertOne(doc)
}

export async function getSaveAndExitRecord(token) {
  const db = await getMongoDb()
  const collection = db.collection(config.get('mongo.saveAndExitCollection'))
  return collection.findOne({ _id: token })
}

export async function updateSaveAndExitRecord(token, fields) {
  const db = await getMongoDb()
  const collection = db.collection(config.get('mongo.saveAndExitCollection'))
  return collection.updateOne({ _id: token }, { $set: fields })
}

export async function saveUserAnswers(referenceNumber, usersAnswers, lpaName) {
  if (!referenceNumber) {
    throw new Error('Missing $$__referenceNumber in context.state')
  }

  const db = await getMongoDb()
  const collection = db.collection(config.get('mongo.collection'))

  const document = {
    usersAnswers,
    created_at: new Date().toISOString(),
    key: lpaName ?? ''
  }

  return collection.updateOne(
    { _id: referenceNumber },
    { $set: document },
    { upsert: true }
  )
}

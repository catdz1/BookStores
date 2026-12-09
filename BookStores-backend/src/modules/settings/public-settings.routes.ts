import { Router } from 'express'
import { getPublicStoreSettings } from './public-settings.service.js'

const router = Router()

router.get('/public', async (_req, res) => {
  const settings = await getPublicStoreSettings()
  res.json({ success: true, data: settings })
})

export default router

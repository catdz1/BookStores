import { Router } from 'express'
import { editorialController } from './editorial.controller.js'

const router = Router()
router.get('/', editorialController.list)
router.get('/:slug', editorialController.detail)

export default router

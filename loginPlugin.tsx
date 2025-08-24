/**
 * WX Eclipse Website Builder Core Engine
 * Copyright (C) 2025 WX Eclipse. All rights reserved.
 * 
 * This source code is proprietary and confidential.
 * Unauthorized copying, modification, distribution, or use of this file,
 * via any medium, is strictly prohibited.
 * 
 * This file contains the core builder engine that powers WX Eclipse's
 * visual website editor and component management system.
 * 
 * Written and maintained by the WX Eclipse Team
 */

import { useEffect } from 'react'
import { Plugin } from '../plugins'
import { useBuilder } from '../../../func/hooks/useBuilder'
import { BuilderComponent } from '../../../func/builder'
import { faUser, faUserAlt, faUsersCog } from '@fortawesome/free-solid-svg-icons'

import AuthDashboard from './ui'

interface IWxLoginPluginProps {
  settings: Plugin
}

export const loginForm: BuilderComponent = {
  id: 'wx-login',
  type: 'plugin',
  pluginName: 'Authentication',
  content: 'Login Form',
  icon: faUser,
  plugin: 'Login',
  pluginSettings: [

  ]
}

export const account: BuilderComponent = {
id: 'wx-account',
type: 'plugin',
pluginName: 'Authentication',
content: 'Account',
icon: faUsersCog,
plugin: 'Account',
pluginSettings: [
{ name: 'User ID', value: '', description: 'Change the default ID of the user logged in', type: 'string'}          
],
} 

export const registerForm: BuilderComponent = {
id: 'wx-register',
type: 'plugin',
pluginName: 'Authentication',
content: 'Register Form',
icon: faUserAlt,
plugin: 'Register',
}


// #src\components\plugins\wx-login\loginPlugin.tsx
export default function FirebasePlugin({
  settings,
}: IWxLoginPluginProps) {
    const { addAvailableComponent } = useBuilder()
    useEffect(() => {        
          addAvailableComponent([
                loginForm,
                account,
                registerForm
            ], 'WX Auth')                     
    }, [])             

  return (
    <div className="popout dialog site__editor dialog__full __tool__edit web__editor__dialog Authentication">
      <div className="dialog__body">
          <div className="dialog__header">
            <h3 className="dialog__title">WX Auth</h3>
          </div>
          <div className="dialog__content">
            <div className="dialog__body">
              <div className="auth__management__container">
                <AuthDashboard pluginSettings={settings} />
              </div>
          </div>
      </div>      
    </div>
    </div>
  )
}

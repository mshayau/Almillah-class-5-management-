import React from 'react';
import { AuthView } from './AuthView';

export const LoginView: React.FC<{ 
  onEnterDashboard?: () => void; 
  onReturnToHomepage?: () => void; 
}> = ({ onEnterDashboard = () => {}, onReturnToHomepage = () => {} }) => {
  return <AuthView onEnterDashboard={onEnterDashboard} onReturnToHomepage={onReturnToHomepage} />;
};

export default LoginView;

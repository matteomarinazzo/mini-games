import { checkRealConnection } from './network.js';

if ('serviceWorker' in navigator) {
    (async () => {
        try {
            const registration = await navigator.serviceWorker.register('./sw.js', {
                scope: './',
                updateViaCache: 'none'
            });

            console.log('✅ SW enregistré ! Scope:', registration.scope);

            const checkForSwUpdate = async () => {
                if (!navigator.onLine) return;
                try {
                    const isOnline = await checkRealConnection();
                    if (isOnline) {
                        await registration.update();
                    }
                } catch {
                    // Ignorer si hors-ligne
                }
            };

            // Vérification immédiate dès le démarrage si connecté
            checkForSwUpdate();

            function showToast(message, type, duration = 2500) {
                const toast = document.createElement('div');
                toast.className = 'toast';
                if (type === 'success') {
                    toast.classList.add('toast-success');
                }
                toast.setAttribute('role', 'status');
                toast.textContent = message;
                document.body.appendChild(toast);

                setTimeout(() => toast.remove(), duration);
            }

            // Après le rechargement, afficher le message de confirmation
            if (sessionStorage.getItem('sw_update_done') === 'true') {
                sessionStorage.removeItem('sw_update_done');
                showToast('Mise à jour effectuée', 'success', 2500);
            }

            // Vérifier les mises à jour toutes les 30 minutes
            setInterval(() => {
                checkForSwUpdate();
            }, 30 * 60 * 1000);

            // Vérifier aussi au retour sur l’onglet ou au retour de la connexion
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    checkForSwUpdate();
                }
            });
            window.addEventListener('online', checkForSwUpdate);

            // Nouveau SW installé : lui demander de s’activer
            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                if (!newWorker) return;

                newWorker.addEventListener('statechange', () => {
                    if (
                        newWorker.state === 'installed' &&
                        navigator.serviceWorker.controller
                    ) {
                        console.log('[SW] 🆕 Nouvelle version installée, activation...');
                        newWorker.postMessage({ type: 'SKIP_WAITING' });
                    }
                });
            });

            // Nouveau SW actif : recharger rapidement
            let refreshing = false;

            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (refreshing) return;
                refreshing = true;

                console.log('[SW] 🔁 Nouvelle version active.');

                sessionStorage.setItem('sw_update_done', 'true');
                showToast('Mise à jour en cours…', '', 1000);

                setTimeout(() => {
                    window.location.reload();
                }, 350);
            });

        } catch (error) {
            console.error('❌ Erreur d’enregistrement du SW:', error);
        }
    })();
}
import { expect, test } from '@playwright/test';

test.describe('Parcours public', () => {
  test('affiche la page d’accueil et ses accès principaux', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'La plateforme des hackers',
    );
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Explorer les hackathons' }),
    ).toBeVisible();
    await expect(
      page.getByRole('main').getByRole('link', { name: 'Créer un compte' }),
    ).toBeVisible();

    for (const label of ['Hackathons', 'Challenges', 'Projets', 'Classement']) {
      await expect(
        page.getByRole('heading', { name: label, exact: true }),
      ).toBeVisible();
    }
  });

  test('navigue entre les sections depuis l’en-tête', async ({ page }) => {
    await page.goto('/');

    await page.getByRole('link', { name: 'Hackathons', exact: true }).first().click();
    await expect(page).toHaveURL(/\/hackathons$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Hackathons',
    );
    await expect(page.getByPlaceholder('Rechercher un hackathon…')).toBeVisible();

    await page.getByRole('link', { name: 'Équipes', exact: true }).first().click();
    await expect(page).toHaveURL(/\/teams$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Équipes');

    await page.getByRole('link', { name: 'Challenges', exact: true }).first().click();
    await expect(page).toHaveURL(/\/challenges$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Challenges',
    );

    await page.getByRole('link', { name: 'Projets', exact: true }).first().click();
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projets');

    await page.getByRole('link', { name: 'Classement', exact: true }).first().click();
    await expect(page).toHaveURL(/\/leaderboard$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Classement',
    );
  });

  test('filtre les hackathons par statut', async ({ page }) => {
    await page.goto('/hackathons');

    await page.getByRole('combobox').first().selectOption('active');
    await page.getByRole('button', { name: 'Filtrer' }).click();

    await expect(page).toHaveURL(/\/hackathons$/);
    await expect(page.getByRole('combobox').first()).toHaveValue('active');
  });

  test('affiche les pages d’information', async ({ page }) => {
    await page.goto('/faq');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Foire aux questions',
    );
    await expect(
      page.getByText('Comment participer aux hackathons ?'),
    ).toBeVisible();

    await page.goto('/sponsors');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Nos sponsors',
    );
    await expect(page.getByText('TechCorp')).toBeVisible();

    await page.goto('/resources');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Ressources d’apprentissage',
    );
    await expect(page.getByText('Ressources sécurité')).toBeVisible();

    await page.goto('/contact');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Contactez-nous',
    );
    await expect(page.getByLabel('Nom')).toBeVisible();
    await expect(page.getByLabel('Message')).toBeVisible();
  });

  test('affiche la vérification email', async ({ page }) => {
    await page.goto('/verify-email');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Vérifiez votre adresse email',
    );
    await expect(
      page.getByRole('button', { name: 'Renvoyer l’email de vérification' }),
    ).toBeVisible();

    await page.goto('/verify-email?sent=1&email=e2e%40example.com');
    await expect(page.getByText('e2e@example.com')).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Renvoyer l’email de vérification' }),
    ).toBeVisible();
  });

  test('affiche la récupération de mot de passe', async ({ page }) => {
    await page.goto('/forgot-password');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Mot de passe oublié',
    );

    await page.goto('/reset-password');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Lien de réinitialisation invalide',
    );

    await page.goto('/login');
    await expect(
      page.getByRole('link', { name: 'Mot de passe oublié ?' }),
    ).toBeVisible();
  });
});

test.describe('Authentification', () => {
  test('valide le formulaire de connexion côté client', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('Email ou username').fill('x');
    await page.getByLabel('Mot de passe').fill('court');
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(
      page.getByText(/at least 8 character|8 caractères/i),
    ).toBeVisible();
  });

  test('valide la robustesse du mot de passe à l’inscription', async ({
    page,
  }) => {
    await page.goto('/register');

    await page.getByLabel('Nom d’utilisateur *').fill('e2e_user');
    await page.getByLabel('Nom complet *').fill('Utilisateur E2E');
    await page.getByLabel('Email *').fill('e2e@example.com');
    await page.getByLabel('Mot de passe *').fill('abcdefgh');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();

    await expect(
      page.getByText(/au moins une minuscule, une majuscule et un chiffre/i),
    ).toBeVisible();
  });

  test('redirige un visiteur non connecté depuis le dashboard', async ({
    page,
  }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/login$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Connexion',
    );
  });
});

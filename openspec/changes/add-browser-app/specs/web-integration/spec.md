## REMOVED Requirements

### Requirement: Activité intégrée (page web externe)
**Reason**: Low Tide, la seule intégration, était un essai ; son adresse (un tunnel ngrok) ne répond plus. Ouvrir un
site se fait désormais pour soi, dans l'application Navigateur (« Application Navigateur »).
**Migration**: un salon resté sur Low Tide repasse au Chat (migration `0010_remove_lowtide_activity`) ; pour montrer
un site au salon, le partager depuis le Navigateur (« Partager l'adresse dans le chat »).

### Requirement: Adresse vérifiée par l'hôte
**Reason**: plus d'intégration dont l'hôte règle l'adresse.
**Migration**: les adresses enregistrées (`rules.web`) sont effacées par la migration `0010_remove_lowtide_activity`.

### Requirement: Page qui ne répond pas
**Reason**: plus d'intégration ; le Navigateur a sa propre carte (« Site incompatible ou injoignable »).
**Migration**: aucune.

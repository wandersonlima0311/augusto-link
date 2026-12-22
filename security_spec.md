# Especificação de Segurança Firestore — Grupo Vorp Bio Executiva

## 1. Invariantes de Dados
1. Apenas administradores verificados (`email == 'pedro.castro@grupovorp.com'` com `email_verified == true`, ou UID presente em `/admins/{uid}`) podem criar, editar ou excluir `/pages/{pageId}` e `/pages/{pageId}/links/{linkId}`.
2. Visitantes públicos podem ler apenas `/pages/{pageId}` (via `get`) e links ativos (`isActive == true`) em `/pages/{pageId}/links`. Links ocultos (`isActive == false`) ficam protegidos.
3. A coleção `/leads/{leadId}` contém PII (`name`, `contact`, `company`). Visitantes não autenticados podem apenas criar um novo lead com `status == 'new'` e `createdAt == request.time`. Nenhuma leitura (`get`/`list`), edição ou exclusão é permitida para não-admins.
4. Campos imutáveis (`createdAt`, `pageId`) nunca podem ser alterados em atualizações.
5. Todas as strings têm verificação explícita de tamanho (`.size()`) e todos os IDs respeitam `^[a-zA-Z0-9_\-]+$`.
6. O campo `updatedAt` em atualizações e `createdAt` em criações devem corresponder a `request.time`.

## 2. "Dirty Dozen" Payloads (Testes de Rejeição Obrigatória)
1. **Shadow Field em Lead Create**: `{ name: "João", contact: "11999999999", company: "ACME", revenueRange: "Até R$ 50 mil/mês", status: "new", createdAt: SERVER_TIME, isAdmin: true }` → `PERMISSION_DENIED`.
2. **Status Forgery em Lead Create**: `{ name: "João", contact: "11999999999", company: "ACME", revenueRange: "Até R$ 50 mil/mês", status: "qualified", createdAt: SERVER_TIME }` → `PERMISSION_DENIED`.
3. **Spoofed Timestamp em Lead Create**: `{ ..., createdAt: "2020-01-01T00:00:00Z" }` → `PERMISSION_DENIED`.
4. **Leitura de PII por Visitante/Usuário Comum**: `getDoc(doc(db, 'leads', 'lead-1'))` ou `getDocs(collection(db, 'leads'))` → `PERMISSION_DENIED`.
5. **Email Spoofing de Admin**: Usuário autenticado com `email: 'pedro.castro@grupovorp.com'` mas `email_verified: false` tentando editar `/pages/main` → `PERMISSION_DENIED`.
6. **Escrita Anônima em Página Pública**: `setDoc(doc(db, 'pages', 'main'), { ... })` sem auth → `PERMISSION_DENIED`.
7. **Cor Hexadecimal Inválida**: Admin tentando salvar `accentColor: "javascript:alert(1)"` → `PERMISSION_DENIED`.
8. **ID Poisoning**: Criar link com ID contendo 200 caracteres ou caracteres inválidos (`../bad`) → `PERMISSION_DENIED`.
9. **Value Poisoning em Update de Lead**: Admin atualizando `status: 12345` → `PERMISSION_DENIED`.
10. **Array Gigante em Metrics**: Admin enviando `metrics` com 50 itens → `PERMISSION_DENIED`.
11. **Listagem de Links Ocultos por Visitante**: Query sem filtro `where('isActive', '==', true)` → `PERMISSION_DENIED`.
12. **Auto-promoção em Admins**: Usuário autenticado tentando criar `/admins/{uid}` → `PERMISSION_DENIED`.

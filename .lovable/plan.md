## 1. Email prijava vklopljena

Trenutno auth logi vračajo `422: Email logins are disabled` (`email_provider_disabled`) ob klicu `/otp`. Google prijava dela, e-pošta ne.

- Vklopim email auth provider za projekt (magic link/OTP tok, ki ga `src/routes/prijava.tsx` že uporablja).
- Ohranim obstoječi UX na strani za prijavo — samo backend flag.

## 2. "0 članov / 0 danes igralo" v družbi Muce

**Vzrok (potrjeno preko baze):** Družba Muce ima v `group_members` 2 vrstici, a `getGroupDashboard` v `src/lib/druzbe.functions.ts` bere člane s PostgREST embedom:

```
.select("user_id, role, joined_at, profiles(id, display_name, avatar_url)")
```

FK na `group_members.user_id` gre na `auth.users(id)`, **ne** na `public.profiles(id)`. PostgREST ne najde relacije `group_members → profiles`, poizvedba tiho odpove (napaka se v UI ne pokaže), `members` je prazen, zato `totalMembers = 0` in `playedToday = 0`.

**Popravek:** V `getGroupDashboard` razdelim v dve zaporedni poizvedbi:
1. `group_members` (brez embeda) za `user_id`, `role`, `joined_at`.
2. `profiles` `.in("id", memberIds)` za `display_name`, `avatar_url`.
Nato združim v `memberList` kot doslej.

## 3. Brisanje družbe (samo lastnik)

- Dodam serversko funkcijo `deleteGroup({ groupId })` v `src/lib/druzbe.functions.ts`, ki uporablja `context.supabase.from("groups").delete().eq("id", groupId).eq("owner_id", context.userId)` — obstoječa RLS `groups delete by owner` že varuje. `group_members` in `group_game_results` se počistijo prek `ON DELETE CASCADE` (če manjka za `group_game_results`, dodam v migraciji).
- V `src/routes/_authenticated/druzbe.$id.tsx`: za lastnika dodam gumb "Izbriši družbo" v uredniškem slogu (poleg gumba "Nova koda"), s potrditvijo (`confirm("Izbrišem družbo? Tega ni mogoče razveljaviti.")`) in navigacijo nazaj na `/druzbe` po uspehu; invalidiram `["my-groups"]`.

## 4. Generičen primer imena družbe

- V `src/routes/_authenticated/druzbe.index.tsx` zamenjam `placeholder="npr. Radio 1 redakcija"` z nevtralnim primerom, npr. `"npr. Sobotna druščina"`.

## Tehnično

- Brez sprememb v igralni logiki, igrah ali domači strani.
- Migracija samo če FK `group_game_results.group_id`/uporabniki nima `ON DELETE CASCADE` — preverim in po potrebi dopolnim.
- Vse spremembe so majhne, ciljno usmerjene, brez preoblikovanja UI-ja družb.

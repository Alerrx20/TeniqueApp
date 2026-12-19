/*
 * delete-account: permanently deletes the account of the signed-in user.
 *
 * Request:  POST { confirm: 'BORRAR' }   // the word the user types in the profile page
 * Response: { deleted: true }
 *
 * The database does the rest: profile, allergies, favorites, drafts and usage counters go with the account.
 * Published recipes stay without their author's name (trigger keep_published_recipes). Photos keep a row in
 * media without an owner, and the daily media-cleanup function removes from R2 the ones no recipe shows.
 */
import { withSupabase } from 'npm:@supabase/server@1'

const json = (body: unknown, status = 200) => Response.json(body, { status })

export default {
  // CORS and the user JWT check are handled by withSupabase
  fetch: withSupabase({ auth: 'user' }, async (req, ctx) => {
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

    // Only ever the caller's own account: the id comes from their verified token, never from the request
    const userId = ctx.userClaims?.id
    if (!userId) return json({ error: 'unauthorized' }, 401)

    let input: { confirm?: unknown } | null
    try {
      input = await req.json()
    } catch {
      return json({ error: 'invalid_json' }, 400)
    }
    if (input?.confirm !== 'BORRAR') return json({ error: 'not_confirmed' }, 400)

    const { error } = await ctx.supabaseAdmin.auth.admin.deleteUser(userId)
    if (error) {
      console.error('account not deleted', error)
      return json({ error: 'server_error' }, 500)
    }
    return json({ deleted: true })
  }),
}

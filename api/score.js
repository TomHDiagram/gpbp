export const config = { runtime: 'edge' };

const SYSTEM_PROMPT = `You are an expert at evaluating AI prompts for beginners learning to use generative AI tools.
You will score a prompt against a 10-point rubric and return ONLY a JSON object with no preamble or markdown.

The rubric:
- mindset (0-1): collaborative language ("can you help me", "could you") vs pure commands ("write", "summarise")
- role_implicit (0-1): is a role inferable?
- role_explicit (0-1): is the role stated explicitly and well-chosen?
- goal_task (0-1): is the immediate task clear?
- goal_purpose (0-1): is the deeper purpose clear?
- context_material (0-1): does it reference the source material?
- context_audience (0-1): does it identify the audience?
- constraints_scope (0-1): at least one constraint on content, scope, or length?
- constraints_avoid (0-1): does it say what to avoid?
- output_format (0-1): does it specify format, structure, length, or tone?

Return ONLY:
{
  "scores": { "mindset":0,"role_implicit":0,"role_explicit":0,"goal_task":0,"goal_purpose":0,"context_material":0,"context_audience":0,"constraints_scope":0,"constraints_avoid":0,"output_format":0 },
  "total": 0,
  "improvements": ["actionable suggestion for each 0-scored item, max 3"]
}`;

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      }
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  try {
    const { scenario, promptText } = await req.json();

    if (!scenario || !promptText) {
      return new Response(JSON.stringify({ error: 'Missing scenario or promptText' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const anthropicResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 800,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: `Scenario: ${scenario}\n\nStudent prompt: ${promptText}` }]
      })
    });

    const data = await anthropicResponse.json();

    if (!anthropicResponse.ok) {
      return new Response(JSON.stringify({ error: 'Anthropic API error', detail: data }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const raw = data.content.map(i => i.text || '').join('');
    const result = JSON.parse(raw.replace(/```json|```/g, '').trim());

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: 'Internal server error', detail: err.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

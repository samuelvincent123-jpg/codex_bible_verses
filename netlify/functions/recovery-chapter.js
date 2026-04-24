const BASE_URL = 'https://text.recoveryversion.bible/';

exports.handler = async function handler(event) {
  const file = event.queryStringParameters?.file;

  if (!file || typeof file !== 'string') {
    return {
      statusCode: 400,
      headers: {
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({ error: 'Missing required "file" query parameter.' }),
    };
  }

  if (!/^[A-Za-z0-9_.-]+\.htm$/.test(file)) {
    return {
      statusCode: 400,
      headers: {
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({ error: 'Invalid file value.' }),
    };
  }

  try {
    const response = await fetch(`${BASE_URL}${file}`, {
      headers: {
        'user-agent': 'RecoveryVerseRefresh/1.0',
      },
    });

    if (!response.ok) {
      return {
        statusCode: response.status,
        headers: {
          'content-type': 'application/json; charset=utf-8',
        },
        body: JSON.stringify({ error: `Upstream returned ${response.status}.` }),
      };
    }

    const html = await response.text();

    return {
      statusCode: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=3600',
      },
      body: html,
    };
  } catch (error) {
    return {
      statusCode: 502,
      headers: {
        'content-type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({
        error: error instanceof Error ? error.message : 'Failed to reach Recovery Version source.',
      }),
    };
  }
};

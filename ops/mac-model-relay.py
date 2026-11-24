"""Relay TLS CONNECT only for the official model endpoint through the local proxy."""

import asyncio, json, os, pathlib, urllib.parse

url = urllib.parse.urlsplit(os.environ["RESUME_MAC_PROXY"])
assert (
    url.hostname in ("127.0.0.1", "localhost")
    and url.scheme == "http"
    and not url.username
)


async def handle(reader, writer):
    upstream = None
    try:
        hdr = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 5)
        if hdr.split(b"\r\n")[0] not in (
            b"CONNECT api.openai.com:443 HTTP/1.1",
            b"CONNECT api.openai.com:443 HTTP/1.0",
        ):
            return
        remote, upstream = await asyncio.open_connection(url.hostname, url.port)
        upstream.write(
            b"CONNECT api.openai.com:443 HTTP/1.1\r\nHost: api.openai.com:443\r\n\r\n"
        )
        await upstream.drain()

        async def copy(src, dest):
            while chunk := await src.read(65536):
                dest.write(chunk)
                await dest.drain()
            if dest.can_write_eof():
                dest.write_eof()

        await asyncio.wait_for(
            asyncio.gather(copy(remote, writer), copy(reader, upstream)), 180
        )
    except (OSError, asyncio.IncompleteReadError, TimeoutError):
        pass
    finally:
        if upstream:
            upstream.close()
        writer.close()


async def main():
    server = await asyncio.start_server(handle, "127.0.0.1", 14972)
    async with server:
        await server.serve_forever()


asyncio.run(main())

"""Relay TLS CONNECT for the model and project budget endpoints through the local proxy."""

import asyncio, os, urllib.parse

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
        line = hdr.split(b"\r\n", 1)[0].split()
        hosts = {b"api.openai.com:443", b"resume-agent-budget.wuchao441.workers.dev:443"}
        if len(line) != 3 or line[0] != b"CONNECT" or line[1] not in hosts or line[2] not in (b"HTTP/1.0", b"HTTP/1.1"):
            return
        remote, upstream = await asyncio.open_connection(url.hostname, url.port)
        upstream.write(b"CONNECT " + line[1] + b" HTTP/1.1\r\nHost: " + line[1] + b"\r\n\r\n")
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
